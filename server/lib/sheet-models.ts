import { object, string, array, any, type InferOutput } from 'valibot';


// l'intero documento
export const SheetSchema = object({
    id: string(),
    title: string(),
    // struttura: riga > colonna > paragrafo (3 livelli)
    sections: array(object({
        className: string(),

        // colonne
        sections: array(object({
            className: string(),

            // paragrafi: text contiene il JSON del documento Tiptap
            // (o stringa HTML legacy: Tiptap accetta entrambi)
            sections: array(object({
                className: string(),
                text: any(),
                icon: string(),
            })),
        })),
    }))
});


// Tipo TypeScript derivato dallo schema
export type Sheet = InferOutput<typeof SheetSchema>;

// nodo della gerarchia a qualsiasi profondità (tipo libero, usato dai metodi del client)
// text e icon esistono solo sui paragrafi; l'id DOM è effimero e vive in un WeakMap nel client
export type SheetNode = {
    className: string;
    sections: SheetNode[];
    text?: unknown;
    icon?: string;
};
