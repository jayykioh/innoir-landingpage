"use client";

// Adapted from ui-layouts (MIT, Copyright (c) 2024 UI LAYOUT, https://github.com/ui-layouts/uilayouts).

import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

type AccordionProps = {
    items: { title: string; content: string }[];
};

export function Accordion({ items }: AccordionProps) {
    const id = useId();
    const [activeIndex, setActiveIndex] = useState<number | null>(0);

    return items.map((item, index) => {
        const isActive = activeIndex === index;

        return (
            <div key={item.title} className="border-b border-white/15">
                <h3 className="font-sans! normal-case! tracking-normal!">
                    <button
                        type="button"
                        id={`${id}-header-${index}`}
                        aria-expanded={isActive}
                        aria-controls={isActive ? `${id}-panel-${index}` : undefined}
                        onClick={() => setActiveIndex(isActive ? null : index)}
                        className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-lg font-semibold text-white transition-colors hover:text-white/70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:text-xl"
                    >
                        {item.title}
                        <ChevronDown className={cn("shrink-0 transition-transform", isActive && "rotate-180")} aria-hidden="true" />
                    </button>
                </h3>
                <AnimatePresence initial={false}>
                    {isActive && (
                        <motion.div
                            id={`${id}-panel-${index}`}
                            role="region"
                            aria-labelledby={`${id}-header-${index}`}
                            initial={{ height: 0 }}
                            animate={{ height: "auto" }}
                            exit={{ height: 0 }}
                            transition={{ type: "spring", duration: 0.3, bounce: 0 }}
                            className="overflow-hidden"
                        >
                            <p className="max-w-prose pb-6 text-base leading-7 text-white/70">{item.content}</p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        );
    });
}
