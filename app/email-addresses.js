const emailPattern = /^[^\s@,;<>]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i;

export function isEmail(value) {
  return value.length <= 254 && emailPattern.test(value);
}

export function uniqueRecipients(values) {
  const recipients = new Map();
  for (const address of values.map((entry) => entry.trim()).filter(Boolean)) {
    const key = address.toLowerCase();
    if (!recipients.has(key)) recipients.set(key, address);
  }
  return [...recipients.values()];
}
