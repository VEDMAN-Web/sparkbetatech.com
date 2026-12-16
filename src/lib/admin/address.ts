// Text fields with these names hold a web address. They are checked on save and drawn with the page chooser.
const ADDRESS_KEYS = ['href', 'url', 'path', 'mapUrl'];
export const isAddressKey = (key: string) => ADDRESS_KEYS.includes(key);
