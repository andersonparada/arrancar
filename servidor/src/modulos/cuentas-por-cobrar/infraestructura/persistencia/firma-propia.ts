import { sql } from 'drizzle-orm';
import { pgPolicy } from 'drizzle-orm/pg-core';
import { rolAplicacion } from '../../../core/base-datos/columnas.js';
import { usuarioActual } from './compartido.js';

/** Nadie registra un renglón de dinero a nombre de otra persona: al crearlo, `creado_por` es quien lo crea. */
export const firmaPropia = () =>
  pgPolicy('firma_propia', {
    as: 'restrictive',
    for: 'insert',
    to: rolAplicacion,
    withCheck: sql.raw(`creado_por = ${usuarioActual}`),
  });
