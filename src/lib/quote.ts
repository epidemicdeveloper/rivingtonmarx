import 'server-only';

const email = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const inquiryFields = {
  fullName: 120, phone: 50, email: 254, street: 200, city: 100, state: 100, zip: 20,
  projectType: 80, budget: 80, referral: 80, details: 2400,
} as const;
const options = {
  projectType: ['New Construction', 'Renovation/Remodel', 'Furnishing/Decor'],
  budget: ['$100,000 – $250,000', '$250,000 – $500,000', '$500,000 – $1,000,000', '$1,000,000+'],
  referral: ['Referral', 'Instagram', 'Pinterest', 'Google', 'Publication', 'ChatGPT or other AI', 'Other'],
  rooms: ['Entire Home', 'Bath', 'Bedroom', 'Dining', 'Kitchen', 'Living', 'Office'],
  time: ['Morning', 'Afternoon', 'Evening'],
};

export function quoteDelivery() {
  if (process.env.SITE_QUOTE_DELIVERY !== 'resend') return null;
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_QUOTE_FROM?.trim();
  const to = process.env.RESEND_QUOTE_TO?.trim();
  const fromAddress = from?.match(/<([^<>]+)>$/)?.[1] ?? from;
  if (!key?.startsWith('re_') || !from || !fromAddress || !email.test(fromAddress) || /[\r\n]/.test(from) || !to || !email.test(to)) return null;
  return { key, from, to };
}

function validChoices(input: unknown, allowed: string[]): input is string[] {
  return Array.isArray(input) && input.length > 0 && input.length <= allowed.length &&
    new Set(input).size === input.length && input.every(item => allowed.includes(item));
}

export function validateInquiry(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  const id = value.id;
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return null;
  const fields: Partial<Record<keyof typeof inquiryFields, string>> = {};
  for (const [key, limit] of Object.entries(inquiryFields)) {
    const data = value[key];
    if (typeof data !== 'string' || data.length > limit) return null;
    const entry = data.trim();
    if (key !== 'details' && (!entry || /[\u0000-\u001f\u007f]/.test(entry))) return null;
    fields[key as keyof typeof inquiryFields] = entry;
  }
  if (!email.test(fields.email ?? '') || (fields.phone?.match(/\d/g)?.length ?? 0) < 7 ||
      !options.projectType.includes(fields.projectType ?? '') || !options.budget.includes(fields.budget ?? '') ||
      !options.referral.includes(fields.referral ?? '') || !validChoices(value.rooms, options.rooms) ||
      !validChoices(value.time, options.time)) return null;
  return {
    id,
    replyTo: fields.email,
    text: [
      'Project quote inquiry', '',
      `Name: ${fields.fullName}`, `Phone: ${fields.phone}`, `Email: ${fields.email}`,
      `Address: ${fields.street}, ${fields.city}, ${fields.state} ${fields.zip}`,
      `Project: ${fields.projectType}`, `Budget: ${fields.budget}`, `Rooms: ${value.rooms.join(', ')}`,
      `Best time to reach: ${value.time.join(', ')}`, `Referral: ${fields.referral}`,
      '', 'Additional details', fields.details || 'None provided.',
    ].join('\n'),
  };
}
