import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { pictures, isDemo, photo } from "../components/PropertyCard";
import { address, label, mapLink } from "./locations";
async function crop(src, ratio) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await Promise.race([
    img.decode(),
    new Promise((_, reject) => setTimeout(reject, 6000)),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = Math.round(1280 / ratio);
  const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
  canvas
    .getContext("2d")
    .drawImage(
      img,
      (canvas.width - img.width * scale) / 2,
      (canvas.height - img.height * scale) / 2,
      img.width * scale,
      img.height * scale,
    );
  return canvas.toDataURL("image/jpeg", 0.86);
}
export async function brochure(p) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" }),
    green = [17, 60, 47];
  const urls = pictures(p).slice(0, 2);
  let stock = !p.imageUrl && !p.images?.length;
  const images = await Promise.all(
    urls.map(async (src, i) => {
      const ratio = (urls.length === 1 ? 178 : i ? 59 : 116) / 69;
      try {
        return await crop(src, ratio);
      } catch {
        stock = true;
        return crop(photo(i ? 5 : 2), ratio);
      }
    }),
  );
  pdf.setFillColor(...green).rect(0, 0, 210, 26, "F");
  pdf
    .setTextColor(250, 235, 195)
    .setFont("times", "bold")
    .setFontSize(23)
    .text("NestLedger", 16, 17);
  pdf
    .setFont("helvetica", "normal")
    .setFontSize(10)
    .text(
      p.propertyType.toUpperCase() +
        "   /   FOR " +
        p.listingType.toUpperCase(),
      194,
      16,
      { align: "right" },
    );
  pdf.addImage(images[0], "JPEG", 16, 33, images.length === 1 ? 178 : 116, 69);
  if (images[1]) pdf.addImage(images[1], "JPEG", 135, 33, 59, 69);
  pdf
    .setTextColor(...green)
    .setFontSize(9)
    .text(
      [
        isDemo(p) ? "Fictional demo listing" : "Listing information",
        stock ? "Representative photography" : "Listing photographs",
        label(p),
      ].join("  |  "),
      16,
      109,
    );
  pdf.setFont("times", "bold").setFontSize(21);
  const title = pdf.splitTextToSize(p.title, 178);
  pdf.text(title, 16, 122);
  const y = 125 + title.length * 8;
  pdf
    .setFont("helvetica", "bold")
    .setFontSize(13)
    .text(
      "INR " +
        p.price.toLocaleString("en-IN") +
        (p.listingType === "Rent" ? " per month" : ""),
      16,
      y,
    );
  pdf
    .setFontSize(10)
    .textWithLink("Open Google Maps", 158, y, { url: mapLink(p) });
  const details = [
    ["Location", address(p)],
    ["Status", p.availability],
    [
      "Specifications",
      [
        p.area && p.area + " sq ft",
        p.bedrooms && p.bedrooms + " bedrooms",
        p.bathrooms && p.bathrooms + " bathrooms",
        p.furnishing,
        p.landCategory,
        p.dimensions,
        p.facing,
        p.roadWidth && p.roadWidth + " ft road",
      ]
        .filter(Boolean)
        .join(" / "),
    ],
    ["Description", p.description],
    ["Amenities", p.amenities?.join(", ")],
    [
      "Contact",
      isDemo(p)
        ? "Demo only"
        : [
            p.contact.name,
            ["Email", "All"].includes(p.contactMode) && p.contact.email,
            ["Call", "All", "Call and WhatsApp"].includes(p.contactMode) &&
              p.contact.phone,
          ]
            .filter(Boolean)
            .join(" / "),
    ],
  ];
  autoTable(pdf, {
    startY: y + 6,
    margin: { left: 16, right: 16, top: 20, bottom: 22 },
    body: details.filter((row) => row[1]),
    theme: "plain",
    styles: { cellPadding: 3.5, fontSize: 10, textColor: green },
    columnStyles: { 0: { cellWidth: 38, fontStyle: "bold" } },
    alternateRowStyles: { fillColor: [246, 244, 235] },
  });
  for (let i = 1; i <= pdf.getNumberOfPages(); i++) {
    pdf.setPage(i);
    pdf
      .setFont("helvetica", "normal")
      .setTextColor(...green)
      .setFontSize(9)
      .text(
        "NestLedger    /    Verify location, availability and documents independently.",
        16,
        286,
      )
      .text(String(i), 190, 286);
  }
  pdf.save("NestLedger-" + p._id + ".pdf");
}
