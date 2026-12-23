/**
 * Prueba de integración contra PostgreSQL: un cambio de una variable `auditada` se guarda junto con su rastro en
 * `core.auditoria` en la misma transacción; si el rastro falla, el valor tampoco queda.
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { configuracion } from '../../../../../configuracion.js';
import { bd, grupoConexiones } from '../../../base-datos/conexion.js';
import { migrarModulos } from '../../../base-datos/migrador.js';
import { bdPropietario } from '../../../base-datos/sembrado-de-prueba.soporte.js';
import type { Auditoria } from '../../../compartido/aplicacion/auditoria.js';
import { AuditoriaPostgres } from '../../../compartido/infraestructura/auditoria-postgres.js';
import { auditoria } from '../../../compartido/infraestructura/persistencia/auditoria.tablas.js';
import { UnidadDeTrabajoPostgres } from '../../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuentas } from '../../../cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../identidad/infraestructura/persistencia/usuarios.tablas.js';
import { definirConfiguracion } from '../../../modulos-sistema/definicion-modulo.js';
import { definicionesModulos } from '../../../../indice.js';
import { EstablecerValor } from '../../aplicacion/casos-uso/establecer-valor.js';
import { RastroDeConfiguracion } from '../../aplicacion/rastro-de-configuracion.js';
import { CatalogoFijo, InstalacionFija } from '../../pruebas/dobles-de-configuracion.js';
import { configuraciones } from './configuraciones.tablas.js';
import { RepositorioConfiguracionesDrizzle } from './repositorio-configuraciones.drizzle.js';
import { vaciarTablas } from '../../../base-datos/vaciar-tablas.soporte.js';

const variable = definirConfiguracion({
  clave: 'prueba.controles.apagar',
  descripcion: 'Variable auditada de prueba.',
  esquema: z.boolean(),
  predeterminado: false,
  niveles: ['empresa'],
  auditada: true,
});

class AuditoriaQueFalla implements Auditoria {
  async registrar(): Promise<void> {
    throw new Error('no se pudo auditar');
  }
}

let alcance: { destino: { cuentaId: string; empresaId: string }; modulosActivos: Set<string> };
let usuarioId: string;

const establecerCon = (auditar: Auditoria) =>
  new EstablecerValor({
    repositorio: new RepositorioConfiguracionesDrizzle(bd),
    catalogo: new CatalogoFijo({ prueba: [variable] }),
    rastro: new RastroDeConfiguracion({
      repositorio: new RepositorioConfiguracionesDrizzle(bd),
      auditoria: auditar,
      unidadDeTrabajo: new UnidadDeTrabajoPostgres(bd),
      instalacion: new InstalacionFija(),
    }),
  });

const guardados = () => bdPropietario.select().from(configuraciones).where(eq(configuraciones.clave, variable.clave));

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  await vaciarTablas(bdPropietario.$client, ['core.cuentas', 'core.usuarios']);
  const [cuenta] = await bd.insert(cuentas).values({ nombre: 'Cuenta de prueba' }).returning();
  const [empresa] = await bdPropietario
    .insert(empresas)
    .values({ cuentaId: cuenta!.id, nombre: 'Empresa de prueba' })
    .returning();
  const [usuario] = await bd
    .insert(usuarios)
    .values({ usuario: 'rastro', nombres: 'Rastro', hashContrasena: 'x' })
    .returning();
  usuarioId = usuario!.id;
  alcance = { destino: { cuentaId: cuenta!.id, empresaId: empresa!.id }, modulosActivos: new Set(['prueba']) };
});

afterAll(async () => {
  await bdPropietario.delete(configuraciones).where(eq(configuraciones.clave, variable.clave));
  await bdPropietario.delete(auditoria).where(eq(auditoria.recurso, 'prueba.configuracion'));
  await grupoConexiones.end();
});

describe('configuración auditada en PostgreSQL', () => {
  it('el valor y su rastro se guardan juntos', async () => {
    await establecerCon(new AuditoriaPostgres()).ejecutar({
      ...alcance,
      clave: variable.clave,
      nivel: 'empresa',
      valor: true,
      usuarioId,
      motivo: 'Empresa de una persona',
    });

    const rastro = await bdPropietario.select().from(auditoria).where(eq(auditoria.recurso, 'prueba.configuracion'));
    expect(rastro).toHaveLength(1);
    expect(rastro[0]).toMatchObject({
      registroId: variable.clave,
      accion: 'configurar',
      motivo: 'Empresa de una persona',
      usuarioId,
      empresaId: alcance.destino.empresaId,
      anterior: {
        nivel: 'empresa',
        valorAnterior: false,
        origenAnterior: 'predeterminado',
        guardadoEnElNivel: null,
        valorNuevo: true,
        valorQueQueda: true,
      },
    });
    expect((await guardados()).map((g) => g.valor)).toEqual([true]);
  });

  it('si el rastro falla, el valor no cambia', async () => {
    const intento = establecerCon(new AuditoriaQueFalla()).ejecutar({
      ...alcance,
      clave: variable.clave,
      nivel: 'empresa',
      valor: false,
      usuarioId,
      motivo: 'No debe quedar',
    });

    await expect(intento).rejects.toThrow('no se pudo auditar');
    expect((await guardados()).map((g) => g.valor)).toEqual([true]);
  });
});
