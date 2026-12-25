/** A run's error as one line: its type, then its message. Some messages start with the type themselves (a package's
 *  `showerror` may print it, as JulixBase's StationError does): it is said once. */
export const errorText = ({ type, message }: { type?: string; message: string }) =>
  type && !message.startsWith(`${type}: `) ? `${type}: ${message}` : message;
