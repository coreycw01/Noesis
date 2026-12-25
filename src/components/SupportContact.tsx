import { SUPPORT_CONTACT } from '@/lib/support-contact';

export function SupportContact() {
  return <>email <a href={`mailto:${SUPPORT_CONTACT.email}`}>{SUPPORT_CONTACT.email}</a></>;
}
