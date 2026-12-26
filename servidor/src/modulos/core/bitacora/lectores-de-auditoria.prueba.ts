/**
 * Regla S15: todo lector de `core.auditoria` aplica el filtro de recursos sensibles o está en la lista de abajo con
 * el recurso propio, no sensible, que lee. Un lector nuevo obliga a decidir una de las dos cosas.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { definicionesModulos } from '../../indice.js';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const ESCRITOR = 'core/compartido/infraestructura/auditoria-postgres.ts';

/** Lectores que solo miran recursos sin datos sensibles (los `.soporte.ts` son solo de pruebas). */
const LECTORES_DE_RECURSOS_ABIERTOS: Record<string, readonly string[]> = {
  'core/autorizacion/infraestructura/persistencia/duenos-de-empresas.drizzle.ts': ['core.usuarios'],
  // Solo escribe: el alta no tiene empresa todavía y no puede usar la auditoría de la unidad de trabajo.
  'core/autorizacion/infraestructura/persistencia/nombramiento-en-el-alta.drizzle.ts': ['core.duenos-de-empresas'],
  'empresas/infraestructura/persistencia/historial-de-la-carga.drizzle.ts': ['empresas.cargas-iniciales'],
  'cultivos/infraestructura/persistencia/fotos-de-division.drizzle.ts': ['cultivos.divisiones-de-ciclo'],
  'cuentas-por-pagar/infraestructura/persistencia/documentos-revertidos.drizzle.ts': ['cuentas-por-pagar.documentos'],
  'bancos/infraestructura/persistencia/consultas-de-cambios-de-controles.drizzle.ts': ['bancos.configuracion'],
  'bancos/infraestructura/persistencia/consultas-de-correlativos-de-cheques.drizzle.ts': ['bancos.cheques'],
  'bancos/infraestructura/persistencia/consultas-de-correlativos.drizzle.ts': [
    'bancos.movimientos',
    'bancos.transferencias',
  ],
  'cuentas-por-cobrar/infraestructura/persistencia/foto-de-accesos.consulta.ts': [
    'cuentas-por-cobrar.accesos-a-cajas',
    'core.permisos-de-rol',
    'core.empresas-de-usuario',
    'core.roles',
    'core.usuarios',
    'core.roles-de-usuario',
    'core.permisos-de-usuario',
  ],
  'core/identidad/infraestructura/persistencia/origen-de-las-contrasenas.drizzle.ts': ['core.usuarios'],
  'core/identidad/infraestructura/persistencia/contrasena-puesta-por-otro.ts': ['core.usuarios'],
  'cuentas-por-cobrar/infraestructura/persistencia/reportes-de-ventas/continuidad.consulta.ts': [
    'cuentas-por-cobrar.numeraciones',
  ],
  'cuentas-por-cobrar/infraestructura/persistencia/autorizacion-del-cobro.sql.ts': [
    'cuentas-por-cobrar.cobros',
    'cuentas-por-cobrar.ventas',
  ],
  'cuentas-por-cobrar/infraestructura/persistencia/creacion-de-cobros.consulta.ts': ['cuentas-por-cobrar.cobros'],
  'cuentas-por-cobrar/infraestructura/persistencia/control-de-devoluciones.consulta.ts': ['core.usuarios'],
  'cuentas-por-cobrar/infraestructura/persistencia/rastro-del-tope-directo.consulta.ts': [
    'cuentas-por-cobrar.configuracion',
    'cuentas-por-cobrar.controles',
  ],
  'cuentas-por-cobrar/infraestructura/persistencia/reportes-de-ventas/vencidos.consulta.ts': [
    'cuentas-por-cobrar.ventas',
  ],
  'cuentas-por-cobrar/infraestructura/persistencia/reportes-de-ventas/ventanas-de-funciones.consulta.ts': [
    'cuentas-por-cobrar.funciones',
  ],
  'cuentas-por-cobrar/infraestructura/persistencia/novedades-de-acceso.drizzle.ts': [
    'core.permisos-de-usuario',
    'core.roles-de-usuario',
    'core.permisos-de-rol',
    'core.usuarios',
  ],
  'cuentas-por-cobrar/infraestructura/persistencia/perdidas-de-acceso.drizzle.ts': [
    'core.permisos-de-rol',
    'core.empresas-de-usuario',
    'core.roles',
    'core.usuarios',
    'core.roles-de-usuario',
    'core.permisos-de-usuario',
  ],
};

function archivosDe(carpeta: string): string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory()) return entrada.name === 'migraciones' ? [] : archivosDe(ruta);
    return ruta.endsWith('.ts') ? [ruta] : [];
  });
}

/** Lector por tabla de Drizzle o por SQL crudo (`from core.auditoria`, `join core.auditoria`). */
function leeAuditoria(texto: string): boolean {
  return texto.includes('auditoria.tablas.js') || /\b(from|join)\s+core\.auditoria\b/i.test(texto);
}

const lectores = archivosDe(RAIZ)
  .map((ruta) => relative(RAIZ, ruta).replaceAll('\\', '/'))
  .filter((ruta) => ruta !== ESCRITOR && !ruta.endsWith('.prueba.ts') && !ruta.endsWith('.soporte.ts'))
  .filter((ruta) => leeAuditoria(readFileSync(join(RAIZ, ruta), 'utf8')));

describe('lectores de core.auditoria', () => {
  it('cada uno filtra los recursos sensibles o es un lector de recursos abiertos conocido', () => {
    const sinRegla = lectores.filter(
      (ruta) =>
        !readFileSync(join(RAIZ, ruta), 'utf8').includes('filtro-de-auditoria') &&
        !(ruta in LECTORES_DE_RECURSOS_ABIERTOS),
    );

    expect(sinRegla).toEqual([]);
  });

  it('ningún recurso abierto de la lista es sensible', () => {
    const sensibles = new Set(definicionesModulos.flatMap((m) => (m.recursosSensibles ?? []).map((r) => r.recurso)));
    const abiertos = Object.values(LECTORES_DE_RECURSOS_ABIERTOS).flat();

    expect(abiertos.filter((recurso) => sensibles.has(recurso))).toEqual([]);
  });
});
