import { boolean, date, jsonb, numeric, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import type {
  EsquinaGuardada,
  FormatoDeArchivo,
  MetodoDeDibujo,
  SistemaDeOrigen,
} from '../../dominio/dibujo/dibujo.js';
import type { MultiPoligono } from '../../dominio/dibujo/geometria.js';
import { llavesEIndicesDeDibujo, reglasDeDibujo } from './dibujos.restricciones.js';
import { esquemaParcelas } from './esquema.tablas.js';

/**
 * La forma de cada parcela (caminada o subida). No cambia superficies: eso lo hace una medición. Guarda ubicación, así
 * que lleva el alcance por localidad en su propia política. La geometría no se edita: se dibuja otra vez.
 */
export const dibujos = esquemaParcelas.table(
  'dibujos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    parcelaId: uuid().notNull(),
    localidadId: uuid().notNull(),
    metodo: text().$type<MetodoDeDibujo>().notNull(),
    formatoDeArchivo: text().$type<FormatoDeArchivo>(),
    sistemaDeOrigen: text().$type<SistemaDeOrigen>().notNull(),
    hechoEl: date({ mode: 'string' }).notNull(),
    realizadoPor: text(),
    geometria: jsonb().$type<MultiPoligono>().notNull(),
    geometriaDelPlano: jsonb().$type<MultiPoligono>().notNull(),
    esquinas: jsonb().$type<EsquinaGuardada[]>(),
    vertices: smallint().notNull(),
    areaCalculadaM2: numeric('area_calculada_m2', { precision: 14, scale: 2 }).notNull(),
    perimetroM: numeric('perimetro_m', { precision: 12, scale: 2 }).notNull(),
    margenM2: numeric('margen_m2', { precision: 14, scale: 2 }),
    precisionTipicaM: numeric('precision_tipica_m', { precision: 6, scale: 1 }),
    precisionPeorM: numeric('precision_peor_m', { precision: 6, scale: 1 }),
    errorDeCierreM: numeric('error_de_cierre_m', { precision: 6, scale: 1 }),
    nombreDeArchivo: text(),
    huellaDeArchivo: text(),
    enElPlano: boolean().notNull(),
    claveDeIdempotencia: uuid().notNull(),
    hashDelContenido: text().notNull(),
    estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesEIndicesDeDibujo(t),
    ...reglasDeDibujo(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
