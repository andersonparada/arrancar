/** La clave de una base de cheque de la instalación: texto en minúsculas, inmutable (`bancos.plantillas_de_cheque`). */
export type ClaveDePlantilla = string;

/** La misma forma que el check `plantillas_de_cheque_clave_valida` de la base. */
export const FORMA_DE_CLAVE_DE_PLANTILLA = /^[a-z][a-z0-9_]{2,39}$/;
