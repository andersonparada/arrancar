/**
 * CT-ORI-c: deshacer un hecho mientras otra transacción arma la apertura. El disparador espera el candado de contabilizar
 * y lee el inicio después: sin eso, la baja se anularía y el mayor quedaría distinto del auxiliar.
 */
import { describe, expect, it } from 'vitest';
import { ArmarAperturas } from '../modulos/contabilidad/aplicacion/casos-uso/apertura/armar-aperturas.js';
import { dependenciasDeApertura } from '../modulos/contabilidad/composicion/apertura.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as auxiliar from './soporte/escenario-de-apertura-de-activos.js';
import * as apertura from './soporte/escenario-de-hechos-de-la-apertura.js';
import { operadorDe } from './soporte/orden-de-activos-de-origen.js';

const entorno = usarEntornoApi();

function compuerta() {
  let abrir!: () => void;
  const abierta = new Promise<void>((resolver) => (abrir = resolver));
  return { abrir, abierta };
}

/** Arma la apertura y retiene su transacción, con el candado tomado, hasta que se abra `confirmar`. */
async function armarSinConfirmar({ cuenta }: auxiliar.EmpresaDeApertura) {
  const operador = await operadorDe(cuenta);
  const dependencias = dependenciasDeApertura();
  const armar = new ArmarAperturas(dependencias);
  const armada = compuerta();
  const confirmar = compuerta();
  const transaccion = dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, async () => {
    const inicio = await dependencias.inicios.obtener('exclusivo');
    await armar.ejecutar(operador, inicio!);
    armada.abrir();
    await confirmar.abierta;
  });
  await Promise.race([armada.abierta, transaccion]);
  return { confirmar: confirmar.abrir, transaccion };
}

/** Cuántas transacciones esperan el candado de contabilizar de la empresa. */
async function enEspera(empresaId: string): Promise<number> {
  const [fila] = await comoPropietario<{ n: number }>(
    `select count(*)::int as n from pg_locks l
       join pg_database d on d.oid = l.database and d.datname = current_database()
      where l.locktype = 'advisory' and not l.granted
        and ((l.classid::bigint << 32) | l.objid::bigint) = hashtextextended('contabilidad.contabilizar:' || $1::text, 0)`,
    [empresaId],
  );
  return fila!.n;
}

describe('anular una baja mientras otra transacción arma la apertura', () => {
  it('espera a que se confirme y termina rechazada', async () => {
    const empresa = await apertura.empresaDesdeMarzo(entorno, 'hechosconcurrencia');
    // Este se queda: la apertura tiene algo que armar de Activos fijos.
    await apertura.enUsoDesdeAbril(empresa);
    const activoId = await apertura.enUsoDesdeAbril(empresa);
    const bajaId = await apertura.darDeBaja(empresa, activoId, '2026-04-20');
    await apertura.iniciar(empresa);
    const armado = await armarSinConfirmar(empresa);
    let terminada = false;
    const anulacion = apertura.anularBaja(empresa, bajaId).then((respuesta) => {
      terminada = true;
      return respuesta;
    });
    try {
      await expect.poll(() => enEspera(empresa.cuenta.empresaId), { timeout: 10_000 }).toBe(1);
      expect(terminada).toBe(false);
    } finally {
      armado.confirmar();
      await armado.transaccion;
    }

    const respuesta = await anulacion;

    auxiliar.exigir(respuesta, 422);
    expect(respuesta.cuerpo.error.codigo).toBe('movimiento_incluido_en_la_apertura');
    const [baja] = await comoPropietario('select estado from activos_fijos.bajas where id = $1', [bajaId]);
    expect(baja).toEqual({ estado: 'vigente' });
  });
});
