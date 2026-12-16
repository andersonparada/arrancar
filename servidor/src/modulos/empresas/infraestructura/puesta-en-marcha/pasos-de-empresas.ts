import { and, eq, sql } from 'drizzle-orm';
import { existe } from '../../../core/puesta-en-marcha/infraestructura/existe.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { DefinicionPasoDePuestaEnMarcha } from '../../../core/modulos-sistema/definicion-paso-de-puesta-en-marcha.js';
import { cargasIniciales } from '../persistencia/cargas-iniciales.tablas.js';
import { datosFiscales } from '../persistencia/datos-fiscales.tablas.js';
import { localidades } from '../persistencia/localidades.tablas.js';

const PERMISOS_DE_LA_EMPRESA = ['empresas.ver', 'empresas.editar'];

/** Pasos de «Configurar la empresa» que aporta Empresas: todos bajo la seguridad por filas de la empresa activa. */
export const pasosDeEmpresas: readonly DefinicionPasoDePuestaEnMarcha[] = [
  {
    clave: 'empresas.nit',
    permisos: PERMISOS_DE_LA_EMPRESA,
    /** Hecho cuando la empresa tiene un NIT y no es «CF» (consumidor final). */
    hecho: ({ empresaId }) =>
      existe(sql`
        select 1 from ${empresas}
        where ${and(eq(empresas.id, empresaId), sql`btrim(coalesce(${empresas.nit}, '')) not in ('', 'CF')`)}`),
  },
  {
    clave: 'empresas.razon-social',
    permisos: PERMISOS_DE_LA_EMPRESA,
    hecho: () => existe(sql`select 1 from ${datosFiscales} where ${datosFiscales.razonSocial} is not null`),
  },
  {
    clave: 'empresas.fecha-de-inicio',
    permisos: PERMISOS_DE_LA_EMPRESA,
    hecho: () => existe(sql`select 1 from ${cargasIniciales}`),
  },
  {
    clave: 'empresas.localidades',
    /** Solo con «ver todas» la seguridad por filas deja ver todas las localidades: nunca un «pendiente» falso. */
    permisos: ['empresas.localidades.ver', 'empresas.localidades.ver-todas', 'empresas.localidades.crear'],
    hecho: () => existe(sql`select 1 from ${localidades} where ${localidades.activo}`),
  },
];
