// Checks the customer's details before the request message is built.
export type Contact = {
    name: string;
    phone: string;
    dueDate: string;
    notes: string;
    rush: boolean;
    consent: boolean;
};

export type Errors = Record<string, string>;

/** Field errors keyed by contact field; empty object when valid. `today` is YYYY-MM-DD. */
export function validateContact(contact: Contact, today: string): Errors {
    const errors: Errors = {};
    const name = contact.name.trim();
    if (name.length < 2 || name.length > 100) errors.name = "Nhập họ tên của bạn.";
    const phone = contact.phone.trim();
    const digits = phone.replace(/\D/g, "").length;
    if (phone && (!/^\+?[\d\s.-]+$/.test(phone) || digits < 9 || digits > 15)) errors.phone = "Số điện thoại chưa hợp lệ.";
    const due = contact.dueDate;
    if (due && (!/^\d{4}-\d{2}-\d{2}$/.test(due) || due < today)) errors.dueDate = "Ngày nhận áo phải từ hôm nay trở đi.";
    if (contact.notes.length > 1000) errors.notes = "Ghi chú tối đa 1000 ký tự.";
    if (!contact.consent) errors.consent = "Bạn cần xác nhận quyền sử dụng thiết kế.";
    return errors;
}
