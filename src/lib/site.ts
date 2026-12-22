const storePhone = "+84328244990";

export const siteConfig = {
  name: "INNOIR",
  legalName: "INNOIR Streetwear",
  url: "https://www.innoir.site",
  description:
    "Discover INNOIR Streetwear, the premier local fashion brand in Da Nang, Vietnam. Authentic designs, premium quality, and the spirit of the night market. Est. 2025.",
  shortDescription: "Authentic Streetwear from Da Nang, Vietnam.",
  address: {
    street: "D13 An Thuong 34",
    locality: "Da Nang",
    country: "VN",
  },
  geo: {
    latitude: 16.049561,
    longitude: 108.244352,
  },
  hours: {
    opens: "09:00",
    closes: "21:00",
    label: "9:00 - 21:00",
  },
  stores: [
    {
      id: "innoir-store",
      name: "INNOIR STORE",
      lines: ["D13 An Thuong 34", "Ngu Hanh Son, Da Nang"],
      mapQuery: "D13 An Thuong 34, Ngu Hanh Son, Da Nang",
      mapUrl: "https://www.google.com/maps/search/?api=1&query=D13+An+Thuong+34%2C+Ngu+Hanh+Son%2C+Da+Nang",
      phones: [storePhone.replace(/^\+84/, "0")],
      hours: { opens: "09:00", closes: "21:00", label: "9:00 - 21:00" },
    },
    {
      id: "aura-compound",
      name: "AURA COMPOUND",
      lines: ["Tầng 3, 46 Điện Biên Phủ", "Thanh Khê, Đà Nẵng"],
      mapQuery: "16.0661325,108.2033026",
      mapUrl: "https://maps.app.goo.gl/JZ7c3p1Lsh1QMdJaA",
      phones: ["+84 854 229 345", "+84 762 638 029", "+84 385 171 694"],
      // TODO: cập nhật giờ mở cửa & hình ảnh chi tiết sau khi user gửi
      hours: { opens: "09:00", closes: "21:00", label: "9:00 - 21:00" },
    },
  ],
  phone: storePhone,
  social: {
    instagram: {
      label: "Instagram",
      handle: "@innoir.store",
      url: "https://www.instagram.com/innoir.store/",
    },
    facebook: {
      label: "Facebook",
      url: "https://www.facebook.com/profile.php?id=61568012726039",
    },
    threads: {
      label: "Threads",
      handle: "@innoir.store",
      url: "https://www.threads.com/@innoir.store",
    },
    whatsapp: {
      label: "WhatsApp",
      url: "https://wa.me/84328244990",
    },
  },
  ogImage: "/photo/logo.png",
  grandOpeningImage: "/photo/grandopening.jpg",
} as const;

export function phoneHref(phone: string) {
  return "tel:" + phone.replace(/\s/g, "").replace(/^0/, "+84");
}

export const socialProfileUrls = [
  siteConfig.social.instagram.url,
  siteConfig.social.facebook.url,
  siteConfig.social.threads.url,
] as const;

export const routes = {
  home: "/",
  shop: "/shop",
  community: "/community",
  identity: "/identity",
  invitationCreate: "/invitation/create",
  links: "/links",
  service: "/service",
  serviceCustomize: "/service/customize",
} as const;

export function absoluteUrl(path = "/") {
  return new URL(path, siteConfig.url).toString();
}
