import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { definicionesModulos } from '../../indice.js';
import { bd, grupoConexiones } from '../base-datos/conexion.js';
import { migrarModulos } from '../base-datos/migrador.js';
import { bdPropietario } from '../base-datos/sembrado-de-prueba.soporte.js';
import type { Operador } from '../compartido/aplicacion/operador.js';
import { ejecutorActual } from '../compartido/infraestructura/ejecutor-actual.js';
import {
  transaccionEnCurso,
  UnidadDeTrabajoPostgres,
} from '../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { RepositorioConfiguracionesDrizzle } from '../configuracion/infraestructura/persistencia/repositorio-configuraciones.drizzle.js';
import { cuentas } from '../cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../identidad/infraestructura/persistencia/usuarios.tablas.js';
import { establecerRegistroModulos } from '../modulos-sistema/registro-global.js';
import { RegistroModulos } from '../modulos-sistema/registro-modulos.js';
import { Mediador } from './aplicacion/mediador.js';
import { ModulosActivosDeLaCuentaEnRegistro } from './infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { vaciarTablas } from '../base-datos/vaciar-tablas.soporte.js';

declare module '../contratos/mediador.contratos.js' {
  interface OrdenesEntreModulos {
    'prueba.concurrente': { datos: Record<string, never>; respuesta: void };
  }
}

/** Más transacciones a la vez que conexiones en el grupo (10): cada una necesita, además, una lectura del mediador. */
const TRANSACCIONES_A_LA_VEZ = 12;
const PAUSA_PARA_QUE_TODAS_ABRAN_MS = 300;

const unidadDeTrabajo = new UnidadDeTrabajoPostgres(bd);
let operador: Operador;

function pausar(milisegundos: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, milisegundos));
}

/** Corre `trabajo` en muchas transacciones a la vez; cada una espera a que las demás abran la suya antes de seguir. */
function enMuchasTransacciones(trabajo: () => Promise<unknown>): Promise<unknown[]> {
  const todas = Array.from({ length: TRANSACCIONES_A_LA_VEZ }, () =>
    unidadDeTrabajo.ejecutar(operador, async () => {
      await pausar(PAUSA_PARA_QUE_TODAS_ABRAN_MS);
      return trabajo();
    }),
  );
  return Promise.all(todas);
}

beforeAll(async () => {
  establecerRegistroModulos(new RegistroModulos(definicionesModulos));
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  await vaciarTablas(bdPropietario.$client, ['core.cuentas', 'core.usuarios']);
  const [cuenta] = await bd.insert(cuentas).values({ nombre: 'Cuenta concurrente' }).returning();
  const [usuario] = await bd
    .insert(usuarios)
    .values({ usuario: 'concurrente', nombres: 'Concurrente', hashContrasena: 'x' })
    .returning();
  const [empresa] = await bdPropietario
    .insert(empresas)
    .values({ cuentaId: cuenta!.id, nombre: 'Empresa concurrente' })
    .returning();
  operador = { cuentaId: cuenta!.id, usuarioId: usuario!.id, empresaId: empresa!.id, esSuperacceso: false };
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('conexiones con muchas transacciones a la vez (VYC-P)', () => {
  it('el mediador atiende 12 transacciones simultáneas sin agotar el grupo de conexiones', async () => {
    const mediador = new Mediador({ modulosActivos: new ModulosActivosDeLaCuentaEnRegistro() });
    let atendidas = 0;
    mediador.atender('empresas', 'prueba.concurrente', async () => {
      atendidas += 1;
    });

    await enMuchasTransacciones(() => mediador.enviar(operador, 'prueba.concurrente', {}));

    expect(atendidas).toBe(TRANSACCIONES_A_LA_VEZ);
  });

  it('leer la configuración dentro de 12 transacciones simultáneas tampoco toma otra conexión', async () => {
    const repositorio = new RepositorioConfiguracionesDrizzle(bd);

    const lecturas = await enMuchasTransacciones(() =>
      repositorio.listar({ cuentaId: operador.cuentaId, empresaId: operador.empresaId }),
    );

    expect(lecturas).toHaveLength(TRANSACCIONES_A_LA_VEZ);
  });

  it('las lecturas del mediador y de la configuración corren en la transacción en curso', async () => {
    const dentro = await unidadDeTrabajo.ejecutar(operador, async () => ejecutorActual(bd) === transaccionEnCurso());
    expect(dentro).toBe(true);
    expect(ejecutorActual(bd)).toBe(bd);
  });

  it('cada transacción trae sus tiempos de espera: bloqueos y quietud', async () => {
    const tiempos = await unidadDeTrabajo.ejecutar(operador, async () => {
      const resultado = await transaccionEnCurso().execute(
        sql`select current_setting('lock_timeout') as bloqueo, current_setting('idle_in_transaction_session_timeout') as quietud`,
      );
      return resultado.rows[0];
    });

    expect(tiempos).toEqual({ bloqueo: '5s', quietud: '1min' });
  });
});
