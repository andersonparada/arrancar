/**
 * Cuántos días sigue a la vista un aviso del fin del alta o de una recuperación desde que se marcó «Entendido» (no
 * desde que ocurrió): quien entró con la contraseña temporal de otro podría marcarlo por él, y marcar tarde un aviso
 * viejo no debe hacerlo desaparecer en el acto (SOP-1c, SOP-1d). Es fijo a propósito: controla a soporte.
 */
export const DIAS_A_LA_VISTA_DE_UN_AVISO = 30;
