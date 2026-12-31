import mongoose from "mongoose";

// Use only in isolated tests. No network connections or persistent fixtures.
export function installRecoveryDatabase() {
  const users = [];
  const sessions = [];
  const tokens = [];
  const weddings = [];
  const members = [];
  const invitations = [];
  const tables = [users, sessions, tokens, weddings, members, invitations];
  const db = mongoose.connection;
  const fixtures = { users, sessions, tokens, weddings, members, invitations, failRevocation: false };
  mongoose.connect = async () => mongoose;
  db.transaction = async (work) => {
    const snapshots = tables.map((rows) => rows.map((row) => ({ ...row })));
    try {
      return await work({ fixture: true });
    } catch (error) {
      tables.forEach((rows, i) => rows.splice(0, rows.length, ...snapshots[i]));
      throw error;
    }
  };
  const originalCollection = db.collection.bind(db);
  db.collection = (name, options) => {
    const collection = originalCollection(name, options);
    if (name === "wedding_memberships" || name === "weddings") {
      const records = name === "weddings" ? weddings : members;
      collection.findOne = async (filter) => records.find((row) => matches(row, filter)) ?? null;
    }
    return collection;
  };

  function rows(model) {
    switch (model.modelName) {
      case "Wedding": return weddings;
      case "WeddingMembership": return members;
      case "WeddingMemberInvitation": return invitations;
      case "User": return users;
      case "Session": return sessions;
      case "PasswordResetToken": return tokens;
      default: throw new Error("Unexpected collection");
    }
  }
  function matches(record, filter) {
    return Object.entries(filter).every(([key, value]) => {
      if (value?.$in) return value.$in.includes(record[key]);
      if (value?.$type === "objectId") return record[key] instanceof mongoose.Types.ObjectId;
      if (value?.$gt) return record[key] > value.$gt;
      if (value?.$lte) return record[key] <= value.$lte;
      if (value instanceof mongoose.Types.ObjectId) return value.equals(record[key]);
      if (value === null) return record[key] == null;
      return value === record[key];
    });
  }
  mongoose.Model.init = async function () { return this; };
  mongoose.Model.prototype.save = async function (options) {
    const table = rows(this.constructor);
    if (table === invitations) {
      if (!options?.session?.fixture) throw new Error("Expected transaction");
      await this.validate();
      if (table.some((row) => row.weddingId.equals(this.weddingId) &&
          row.emailNormalized === this.emailNormalized && row.status === "PENDING")) {
        throw Object.assign(new Error("Duplicate"), { code: 11000, keyPattern: { weddingId: 1, emailNormalized: 1 } });
      }
      this.createdAt = new Date();
    }
    if (table === weddings || table === members) {
      if (!options?.session?.fixture) throw new Error("Expected transaction");
      await this.validate();
      const field = table === weddings ? "website.slug" : "userId";
      if (table.some((row) => table === weddings ? row.website.slug === this.website.slug : row.userId.equals(this.userId))) {
        throw Object.assign(new Error("Duplicate"), { code: 11000, keyPattern: { [field]: 1 } });
      }
    }
    table.push(this.toObject());
    return this;
  };
  mongoose.Model.create = async function (input) { return new this(input).save(); };
  mongoose.Query.prototype.exec = async function () {
    const records = rows(this.model);
    const found = records.filter((row) => matches(row, this.getFilter()));
    const [first] = found;
    const changes = this.getUpdate()?.$set;
    switch (this.op) {
      case "countDocuments": return found.length;
      case "find": {
        const { skip = 0, limit = found.length } = this.getOptions();
        return found.sort((a, b) => b.createdAt - a.createdAt || b._id.toString().localeCompare(a._id.toString()))
          .slice(skip, skip + limit);
      }
      case "findOne": return first ? { ...first } : null;
      case "findOneAndUpdate":
        if (!first) return null;
        Object.assign(first, changes);
        return { ...first };
      case "updateOne":
        if (records === weddings) {
          if (!this.getOptions().session?.fixture || this.getUpdate().$inc?.__v !== 1) {
            throw new Error("Expected transactional wedding version increment");
          }
          if (first) first.__v = (first.__v ?? 0) + 1;
          return { matchedCount: found.length, modifiedCount: found.length };
        }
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
