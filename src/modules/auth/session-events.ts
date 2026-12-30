// Only signal that the cookie may have changed. Account and session data stay out of messages.
type SessionChange = "changed" | "logout";
const channelName = "mmm-session";
let localChannel: BroadcastChannel | undefined;

export function notifySessionChange(change: SessionChange) {
  if (typeof BroadcastChannel === "undefined") return;
  // Reuse this tab's listener so an inline sign-in doesn't notify itself and
  // cancel the form's own account check.
  const channel = localChannel ?? new BroadcastChannel(channelName);
  channel.postMessage(change);
  if (!localChannel) channel.close();
}

export function onSessionChange(listener: (change: SessionChange) => void) {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(channelName);
  localChannel = channel;
  channel.onmessage = ({ data }) => {
    if (data === "changed" || data === "logout") listener(data);
  };
  return () => {
    if (localChannel === channel) localChannel = undefined;
    channel.close();
  };
}
