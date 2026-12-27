import { boolean, date, text, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import type { EstadoDelAnimal, OrigenDeAnimal, Propiedad, Proposito, Sexo } from '../../dominio/datos-del-animal.js';
import type { Especie } from '../../dominio/especies.js';
import { unicosEIndicesDeAnimal } from './animales.indices.js';
import { llavesDeAnimal, reglasDeAnimal } from './animales.restricciones.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Los animales de cada empresa. Además de la seguridad por empresa (RLS), cada usuario solo ve los animales de las
 * fincas que ve. `localidad_id`, `parcela_id`, `proposito`, `categoria` y `propiedad` son copias de lo vigente en los
 * historiales (para la lista del hato); las escribe solo el caso de uso que cambia el historial. `lote_id`,
 * `parto_id` enlaza a la cría con su parto (GAN-6); `compra_id` y `baja_id` llevan la llave a su compra y a su baja (GAN-9); solo los escriben los casos de uso de compras y bajas.
 */
export const animales = esquemaGanaderia.table(
  'animales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    arete: text(),
    diio: text(),
    nombre: text(),
    especie: text().$type<Especie>().notNull(),
    sexo: text().$type<Sexo>().notNull(),
    castrado: boolean().default(false).notNull(),
    razaId: uuid(),
    detalleDeRaza: text(),
    fechaDeNacimiento: date(),
    nacimientoEstimado: boolean().default(false).notNull(),
    madreId: uuid(),
    padreId: uuid(),
    padreExterno: text(),
    proposito: text().$type<Proposito>().notNull(),
    categoria: text().notNull(),
    localidadId: uuid().notNull(),
    parcelaId: uuid(),
    loteId: uuid(),
    origen: text().$type<OrigenDeAnimal>().notNull(),
    propiedad: text().$type<Propiedad>().default('propio').notNull(),
    fechaDeAlta: date().notNull(),
    partoId: uuid(),
    compraId: uuid(),
    detalleDeOrigen: text(),
    registroGenealogico: text(),
    estado: text().$type<EstadoDelAnimal>().default('en_hato').notNull(),
    bajaId: uuid(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeAnimal(t),
    ...unicosEIndicesDeAnimal(t),
    ...reglasDeAnimal(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
