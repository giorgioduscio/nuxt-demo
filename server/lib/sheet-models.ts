import { object, string, number, array, optional, type InferOutput, union, literal } from 'valibot';


// l'intero documento
export const SheetSchema = object({
    id: string(),
    title: string(),
    // struttura html
    sections: array(object({
        id: string(),
        className: string(),
        text: string(),
        icon: string(),
        type: string(),

        // contenuto secondario
        sections: array(object({
            id: string(),
            className: string(),
            text: string(),
            icon: string(),
            type: string(),

            // contenuto terziario
            sections: array(object({
                id: string(),
                className: string(),
                text: string(),
                icon: string(),
                type: string(),

                // contenuto quaternario
                sections: array(object({
                    id: string(),
                    className: string(),
                    text: string(),
                    icon: string(),
                    type: string(),
                })),
            })),
        })),
    }))
});


// Tipo TypeScript derivato dallo schema
export type Sheet = InferOutput<typeof SheetSchema>;

// nodo della gerarchia a qualsiasi profondità (tipo libero, usato dai metodi del client)
export type SheetNode = {
    id: string;
    className: string;
    icon: string;
    type: string;
    text: string;
    sections: SheetNode[];
};
