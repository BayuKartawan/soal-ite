import { Document, Packer, Paragraph, TextRun, AlignmentType, HeadingLevel, BorderStyle } from 'docx';
import fs from 'fs';

// Fungsi untuk membuat baris kosong
const emptyLine = () => new Paragraph({ text: "" });

const doc = new Document({
    sections: [{
        properties: {},
        children: [
            // Header / Kop
            new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                    new TextRun({ text: "YAYASAN PENDIDIKAN MADRASAH", bold: true, size: 28 }),
                ],
            }),
            new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                    new TextRun({ text: "MADRASAH IBTIDAIYAH (MI) CONTOH", bold: true, size: 32 }),
                ],
            }),
            new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                    new TextRun({ text: "Tahun Pelajaran 2025/2026", size: 24 }),
                ],
            }),
            new Paragraph({
                border: {
                    bottom: { color: "000000", space: 1, style: BorderStyle.SINGLE, size: 6 },
                },
                children: [new TextRun("")],
            }),
            emptyLine(),

            // Identitas Soal
            new Paragraph({
                children: [
                    new TextRun({ text: "Mata Pelajaran : {subject}", bold: true }),
                    new TextRun({ text: "\t\t\t\t\t\t", children: [] }), // Tab-like spacing
                    new TextRun({ text: "Kelas : {grade}", bold: true }),
                ],
            }),
            new Paragraph({
                children: [
                    new TextRun({ text: "Kurikulum : {curriculum}", bold: true }),
                    new TextRun({ text: "\t\t\t\t\t\t", children: [] }),
                    new TextRun({ text: "Nama : ............................", bold: true }),
                ],
            }),
            emptyLine(),

            // Judul
            new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                    new TextRun({ text: "EVALUASI HASIL BELAJAR {type}", bold: true, underline: {} }),
                ],
            }),
            emptyLine(),

            // Daftar Soal (Looping starts here)
            new Paragraph({ text: "{#results}" }),

            new Paragraph({
                children: [
                    new TextRun({ text: "{no}. ", bold: true }),
                    new TextRun({ text: "{pertanyaan}" }),
                ],
            }),

            // Pilihan Ganda (Hanya jika is_mcq true)
            new Paragraph({ text: "{#is_mcq}" }),
            new Paragraph({
                indent: { left: 720 },
                children: [
                    new TextRun({ text: "{#pilihan}" }),
                    new TextRun({ text: "{.}", break: 1 }),
                    new TextRun({ text: "{/pilihan}" }),
                ],
            }),
            new Paragraph({ text: "{/is_mcq}" }),

            // Essay (Hanya jika is_essay true)
            new Paragraph({ text: "{#is_essay}" }),
            new Paragraph({
                indent: { left: 720 },
                children: [
                    new TextRun({ text: "Jawab: ..........................................................................................................................................", color: "D1D5DB" }),
                ],
            }),
            new Paragraph({ text: "{/is_essay}" }),

            emptyLine(),
            new Paragraph({ text: "{/results}" }), // Looping ends here

            // Kunci Jawaban (Halaman Baru/Bagian Akhir jika perlu)
            emptyLine(),
            new Paragraph({
                alignment: AlignmentType.LEFT,
                children: [
                    new TextRun({ text: "KUNCI JAWABAN & PENJELASAN", bold: true, size: 24 }),
                ],
            }),
            new Paragraph({ text: "{#results}" }),
            new Paragraph({
                children: [
                    new TextRun({ text: "{no}. ", bold: true }),
                    new TextRun({ text: "{#is_mcq}Kunci: {kunci}{/is_mcq}" }),
                    new TextRun({ text: "{#is_essay}Ref: {jawaban_referensi}{/is_essay}" }),
                ],
            }),
            new Paragraph({
                indent: { left: 400 },
                children: [
                    new TextRun({ text: "Penjelasan: {penjelasan}", italics: true, color: "666666" }),
                ],
            }),
            new Paragraph({ text: "{/results}" }),
        ],
    }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("public/template.docx", buffer);
    console.log("File public/template.docx berhasil dibuat!");
});
