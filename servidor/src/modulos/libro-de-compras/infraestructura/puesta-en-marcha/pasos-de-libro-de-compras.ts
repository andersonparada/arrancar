import { sql } from 'drizzle-orm';
import type { DefinicionPasoDePuestaEnMarcha } from '../../../core/modulos-sistema/definicion-paso-de-puesta-en-marcha.js';
import { existe } from '../../../core/puesta-en-marcha/infraestructura/existe.js';
import { datosFiscalesDeEmpresa } from '../persistencia/datos-fiscales.tablas.js';

const REGIMENES_DEROGADOS_SQL = sql.raw(`'contribuyente_agropecuario', 'pequeno_contribuyente_electronico'`);

const vigenciaDeHoyConRegimenDerogado = sql`
  select 1 from (
    select ${datosFiscalesDeEmpresa.regimenIva} as regimen_iva from ${datosFiscalesDeEmpresa}
    where ${datosFiscalesDeEmpresa.vigenteDesde} is null
      or ${datosFiscalesDeEmpresa.vigenteDesde} <= date_trunc('month', current_date)
    order by ${datosFiscalesDeEmpresa.vigenteDesde} desc nulls last
    limit 1
  ) as vigente
  where vigente.regimen_iva in (${REGIMENES_DEROGADOS_SQL})`;

/**
 * Paso fiscal de la guía «Primeros pasos». No se calcula con la fecha de inicio (leerla por el mediador toma un
 * `for share`, que una transacción de solo lectura rechaza con `25006`): el historial de la empresa empieza siempre por
 * la vigencia base (`vigente_desde` nulo), que no se puede quitar y cubre cualquier fecha de inicio. Su existencia da el
 * mismo resultado en cualquier régimen. Se revisa en AY-6 si el contador pide otra lectura.
 */
export const pasosDeLibroDeCompras: readonly DefinicionPasoDePuestaEnMarcha[] = [
  {
    clave: 'libro-de-compras.datos-fiscales',
    permisos: ['empresas.ver', 'empresas.editar'],
    hecho: () =>
      existe(sql`select 1 from ${datosFiscalesDeEmpresa} where ${datosFiscalesDeEmpresa.vigenteDesde} is null`),
  },
  {
    /**
     * Aviso, no casilla (AY-6, P6): «hecho» es que la vigencia fiscal de hoy **no** tiene un régimen de IVA derogado
     * por el Decreto 31-2024 (la empresa sin vigencias tampoco avisa). No cambia la regla del paso anterior ni bloquea.
     * La vigencia de hoy es la del primer día del mes en curso, como en el repositorio del historial.
     */
    clave: 'libro-de-compras.regimen-vigente',
    permisos: ['empresas.ver', 'empresas.editar'],
    hecho: async () => !(await existe(vigenciaDeHoyConRegimenDerogado)),
  },
];
