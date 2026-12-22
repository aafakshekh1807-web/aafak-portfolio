import type { ReactNode } from 'react';
import PageHead from '../components/PageHead.tsx';
import { chatLink, useSite } from '../lib/site.ts';

const Doc = ({ title, lead, children }: { title: string; lead: string; children: ReactNode }) => {
  const { data: site } = useSite();
  return <><PageHead tone="wash" title={title} lead={lead} /><article className="wrap prose !mx-auto pb-24 pt-6">{children}<h2>Contact</h2><p>Message us on <a className="link" href={chatLink(site)} target="_blank" rel="noreferrer">WhatsApp at {site?.business.phoneDisplay ?? '+91 63672 75051'}</a>{site?.business.email && <> or email <a className="link" href={`mailto:${site.business.email}`}>{site.business.email}</a></>}.</p></article></>;
};

export const Privacy = () => (
  <Doc title="Privacy policy" lead="What we collect, why we need it and who can see it.">
    <h2>What we collect</h2><ul><li>Your name, mobile number, WhatsApp number and, if you give it, your email address.</li><li>Academic details for the order: class, or college, course and semester, and the subject.</li><li>Your brief, instructions and the files you upload.</li><li>Your delivery address and, if you share it, your map location.</li><li>Payment method, amount, status and reference. We never see or store card numbers, UPI PINs or passwords.</li></ul>
    <h2>Why we need it</h2><p>To price, make and deliver your order, to check payments, and to contact you about it. We do not sell your information or use it for advertising.</p>
    <h2>Who can see it</h2><p>Only signed-in members of the AssignArt team. Your files are not public. You can see your own order after entering both its ID and your mobile number.</p><p>Some services process information for us when they are in use: Razorpay for online payments, Google for maps, records and file storage, and WhatsApp when you or we open a chat. Their own policies apply to what they handle.</p>
    <h2>Students under 18</h2><p>If you are under 18, a parent or guardian must agree before you order and share your details with us. A parent or guardian can ask us to show, correct or delete a student’s information.</p>
    <h2>In your browser</h2><p>While you fill in the order form, your answers are kept in this browser tab so you do not lose them. They go away when you close the tab. We do not use advertising or tracking cookies.</p>
    <h2>Keeping and deleting</h2><p>Files that are uploaded but never ordered are deleted after about a day. We keep order and payment records for as long as we need them for the service and for our accounts. You can ask us to correct or delete your information, and we will tell you if something has to be kept by law.</p>
  </Doc>
);
export const Terms = () => (
  <Doc title="Terms and conditions" lead="The agreement between you and AssignArt when you place an order.">
    <h2>What we do</h2><p>AssignArt prepares academic documentation, such as assignments, practical files and project files, from the brief and material you give us.</p>
    <h2>Your responsibility</h2><ul><li>Give correct details, instructions and contact information.</li><li>Only upload material you are allowed to share.</li><li>Follow the rules of your school, college or university on outside help. You are responsible for how you use the finished work.</li><li>If you are under 18, order only with the agreement of a parent or guardian.</li></ul>
    <h2>What we will not take on</h2><p>We do not sit exams, answer live tests, impersonate students or produce false certificates, results or signatures. We may decline an order for these or similar reasons.</p>
    <h2>Prices and quotations</h2><p>School work is priced by type of work and number of pages, and the total is shown before you order. College work, and some other work, is priced by quotation. A quotation is valid until the date shown on it, and you owe nothing unless you accept it.</p>
    <h2>Payment</h2><p>An order is marked as paid only after the payment has been confirmed by the payment provider or checked by our team. A screenshot is not proof of payment on its own. If an advance is needed, the order page says so.</p>
    <h2>Deadlines and delivery</h2><p>We work to the deadline you choose once the order is confirmed. Late changes, missing material or unclear instructions can move it, and we will tell you if that happens. Delivery is limited to our service area.</p>
    <h2>Changes and corrections</h2><p>If the finished work does not match your brief, tell us as soon as you can and we will correct our mistake. New requirements added after confirmation may change the price.</p>
  </Doc>
);
export const Refunds = () => (
  <Doc title="Refunds and cancellation" lead="What happens if plans change or something goes wrong.">
    <h2>Before we start</h2><p>You can cancel for a full refund any time before your order moves to Work in progress. Message us with your order ID.</p>
    <h2>After we start</h2><p>Once work is in progress, time and material have been used. We will look at how much is done and tell you what can be refunded before we cancel.</p>
    <h2>If we get it wrong</h2><p>If the work does not match your brief, we will correct it first. If we cannot correct it, or cannot deliver, we will refund what you paid for the part we did not deliver properly.</p>
    <h2>If we cancel</h2><p>If we cannot take on or finish your order, you get back everything you paid for it.</p>
    <h2>How refunds are paid</h2><p>Refunds go back to the original payment method where possible. Online refunds are subject to the processing time of the payment provider and your bank.</p>
    <h2>Quotations</h2><p>Declining a quotation costs nothing.</p>
  </Doc>
);
