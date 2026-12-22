/** Click-to-chat only. Opening this link shows a pre-filled chat; a person still has to press send. */
export function whatsappLink(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

export function fillTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => vars[key] ?? '');
}

export const TEMPLATE_VARIABLES = ['name', 'ref', 'service', 'title', 'total', 'due', 'status', 'deadline', 'address', 'trackUrl', 'upiId'] as const;
