"use client";

import { useMarket } from "@/components/Market";
import ScrollReveal from "./ScrollReveal";
import TextType from "./TextType";

export default function About() {
    const { t, region } = useMarket();
    return (
        <section className="relative w-full border-grid-b border-grid-t" id="about">
            <div className="grid grid-cols-1 md:grid-cols-2 min-h-[60vh]">
                <div className="p-8 md:p-16 flex items-center border-grid-r border-b md:border-b-0">
                    <ScrollReveal
                        key={region}
                        baseOpacity={0.1}
                        enableBlur={true}
                        textClassName="text-4xl md:text-6xl font-display font-bold leading-tight uppercase text-white"
                    >
                        {t("Định hình lại streetwear Đà Nẵng.")}
                    </ScrollReveal>
                </div>
                <div className="p-8 md:p-16 flex flex-col justify-center space-y-6">
                    <div className="text-lg md:text-xl text-gray-300 leading-relaxed font-sans min-h-[150px]">
                        <TextType
                            key={region}
                            text={[
                                t("Phu, Luc và Tai khởi đầu INNOIR từ một xưởng may thủ công tại D13 An Thượng 34, lấy cảm hứng từ văn hóa đường phố Đà Nẵng."),
                                t("Từ đó, INNOIR đã mở rộng sang cơ sở mới và xây dựng bản sắc riêng. Ba nhà sáng lập vẫn trực tiếp phát triển thiết kế và chăm chút từng đường may."),
                            ]}
                            typingSpeed={30}
                            cursorCharacter="_"
                            loop={false}
                            startOnVisible={true}
                            hideCursorWhileTyping={false}
                            cursorBlinkDuration={0.8}
                        />
                    </div>
                    <div className="flex flex-wrap gap-4 pt-4">
                        <span className="px-4 py-2 border border-white/20 rounded-full text-xs md:text-sm uppercase tracking-wider">Est. 2025</span>
                        <span className="px-4 py-2 border border-white/20 rounded-full text-xs md:text-sm uppercase tracking-wider">D13 An Thuong 34</span>
                    </div>
                </div>
            </div>
        </section>
    );
}
