"use client";

import type { ReactNode } from "react";
import { useMarket } from "@/components/Market";
import { policy } from "@/data/printing";
import type { Contact, Errors } from "@/lib/printing/validation";

const FIELD =
    "mt-2 block w-full border border-white/25 bg-transparent px-3 py-3 text-base text-white placeholder:text-white/35 focus-visible:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-invalid:border-red-400";

type Props = { contact: Contact; onChange: (patch: Partial<Contact>) => void; errors: Errors };

export default function InquiryForm({ contact, onChange, errors }: Props) {
    const { t } = useMarket();
    const today = new Date().toLocaleDateString("en-CA");

    const field = (key: keyof Contact, label: string, input: ReactNode, hint?: string) => (
        <div>
            <label htmlFor={`field-${key}`} className="text-sm uppercase tracking-wide text-white/70">{t(label)}</label>
            {input}
            {hint && <p className="mt-1 text-sm text-white/50">{t(hint)}</p>}
            {errors[key] && <p id={`error-${key}`} className="mt-2 text-sm text-red-400">{t(errors[key])}</p>}
        </div>
    );
    const a11y = (key: keyof Contact) => ({
        id: `field-${key}`,
        "aria-invalid": Boolean(errors[key]) || undefined,
        "aria-describedby": errors[key] ? `error-${key}` : undefined,
    });

    return (
        <div className="grid gap-5 sm:grid-cols-2">
            {field("name", "Họ và tên", (
                <input {...a11y("name")} className={FIELD} autoComplete="name" required maxLength={100}
                    value={contact.name} onChange={event => onChange({ name: event.target.value })} />
            ))}
            {field("phone", "Số điện thoại (không bắt buộc)", (
                <input {...a11y("phone")} className={FIELD} type="tel" inputMode="tel" autoComplete="tel" maxLength={30}
                    value={contact.phone} onChange={event => onChange({ phone: event.target.value })} />
            ))}
            {field("dueDate", "Ngày muốn nhận áo (không bắt buộc)", (
                <input {...a11y("dueDate")} className={`${FIELD} [color-scheme:dark]`} type="date" min={today}
                    value={contact.dueDate} onChange={event => onChange({ dueDate: event.target.value })} />
            ), policy.leadTime)}
            <div className="self-center">
                <label className="flex cursor-pointer gap-3 text-base leading-6 text-white/85">
                    <input id="field-rush" type="checkbox" className="mt-1 size-5 shrink-0 accent-white"
                        checked={contact.rush} onChange={event => onChange({ rush: event.target.checked })} />
                    {t("Tôi cần lấy gấp (có phụ thu)")}
                </label>
            </div>
            <div className="sm:col-span-2">
                {field("notes", "Ghi chú (không bắt buộc)", (
                    <textarea {...a11y("notes")} className={`${FIELD} min-h-28`} maxLength={1000}
                        value={contact.notes} onChange={event => onChange({ notes: event.target.value })} />
                ))}
            </div>
            <div className="sm:col-span-2">
                <label className="flex cursor-pointer gap-3 text-base leading-6 text-white/85">
                    <input {...a11y("consent")} type="checkbox" className="mt-1 size-5 shrink-0 accent-white"
                        checked={contact.consent} onChange={event => onChange({ consent: event.target.checked })} />
                    {t("Tôi là chủ sở hữu hoặc đã được phép sử dụng thiết kế này để in.")}
                </label>
                {errors.consent && <p id="error-consent" className="mt-2 text-sm text-red-400">{t(errors.consent)}</p>}
                <p className="mt-3 text-sm leading-6 text-white/50">
                    {t("INNOIR chỉ dùng thiết kế và thông tin bạn gửi để báo giá và thực hiện yêu cầu in này, không chia sẻ cho bên khác.")}
                </p>
            </div>
        </div>
    );
}
