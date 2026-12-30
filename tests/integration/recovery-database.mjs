import mongoose from "mongoose";

// Use only in isolated tests. No network connections or persistent fixtures.
export function installRecoveryDatabase() {
  const users = [];
  const sessions = [];
  const tokens = [];
  const db = mongoose.connection;
  const fixtures = { users, sessions, tokens, failRevocation: false };
  mongoose.connect = async () => mongoose;
  db.transaction = async (work) => {
    const snapshots = [users, sessions, tokens].map((rows) => rows.map((row) => ({ ...row })));
    try {
      return await work({ fixture: true });
    } catch (error) {
      [users, sessions, tokens].forEach((rows, i) => rows.splice(0, rows.length, ...snapshots[i]));
      throw error;
    }
  };
  const originalCollection = db.collection.bind(db);
  db.collection = (name, options) => name === "wedding_memberships"
    ? { findOne: async () => null }
    : originalCollection(name, options);

  function rows(model) {
    switch (model.modelName) {
      case "User": return users;
      case "Session": return sessions;
      case "PasswordResetToken": return tokens;
      default: throw new Error("Unexpected collection");
    }
  }
  function matches(record, filter) {
    return Object.entries(filter).every(([key, value]) => {
      if (value?.$gt) return record[key] > value.$gt;
      if (value instanceof mongoose.Types.ObjectId) return value.equals(record[key]);
      if (value === null) return record[key] == null;
      return value === record[key];
    });
  }
  mongoose.Model.init = async function () { return this; };
  mongoose.Model.prototype.save = async function () {
    rows(this.constructor).push(this.toObject());
    return this;
  };
  mongoose.Model.create = async function (input) { return new this(input).save(); };
  mongoose.Query.prototype.exec = async function () {
    const records = rows(this.model);
    const found = records.filter((row) => matches(row, this.getFilter()));
    const [first] = found;
    const changes = this.getUpdate()?.$set;
    switch (this.op) {
      case "findOne": return first ? { ...first } : null;
      case "findOneAndUpdate":
        if (!first) return null;
        Object.assign(first, changes);
        return { ...first };
      case "updateOne":
        if (first) Object.assign(first, changes);
        return { matchedCount: first ? 1 : 0 };
      case "updateMany":
        for (const record of found) Object.assign(record, changes);
        return { matchedCount: found.length };
      case "deleteMany":
      case "deleteOne":
        if (fixtures.failRevocation && records === sessions) throw new Error("Simulated database failure");
        for (const record of found) records.splice(records.indexOf(record), 1);
        return { deletedCount: found.length };
      default: throw new Error("Unexpected operation");
    }
  };
  return fixtures;
}
