/**
 * CT-ORI-f, P-2: reabrir la carga mientras otra transacción arma la apertura. Armar retiene la fila de la carga: la
 * reapertura espera y, al confirmar, ve la apertura armada y se rechaza.
 */
import { describe, expect, it } from 'vitest';
import { ArmarAperturasDelInicio } from '../modulos/contabilidad/aplicacion/casos-uso/inicio/armar-aperturas-del-inicio.js';
import { dependenciasDeApertura } from '../modulos/contabilidad/composicion/apertura.js';
import { CargaInicialEnMediador } from '../modulos/contabilidad/infraestructura/carga-inicial-en-mediador.js';
import { RepositorioIniciosDrizzle } from '../modulos/contabilidad/infraestructura/persistencia/repositorio-inicios.drizzle.js';
import { ArmarAperturas } from '../modulos/contabilidad/aplicacion/casos-uso/apertura/armar-aperturas.js';
import { CancelarAperturas } from '../modulos/contabilidad/aplicacion/casos-uso/apertura/cancelar-aperturas.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as carga from './soporte/escenario-de-carga-y-modulos.js';
import { operadorDe } from './soporte/orden-de-activos-de-origen.js';

const entorno = usarEntornoApi();

function compuerta() {
  let abrir!: () => void;
  const abierta = new Promise<void>((resolver) => (abrir = resolver));
  return { abrir, abierta };
}

/** Arma la apertura y retiene su transacción hasta que se abra `confirmar`. */
async function armarSinConfirmar(empresa: carga.EmpresaConApertura) {
  const operador = await operadorDe(empresa.escenario.cuenta);
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const apertura = dependenciasDeApertura();
  const casos = new ArmarAperturasDelInicio({
    unidadDeTrabajo,
    auditoria: dependenciasCompartidas().auditoria,
    resueltas: apertura.resueltas,
    repositorio: new RepositorioIniciosDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    aperturas: { armar: new ArmarAperturas(apertura), cancelar: new CancelarAperturas(apertura) },
  });
  const armada = compuerta();
  const confirmar = compuerta();
  const transaccion = unidadDeTrabajo.ejecutar(operador, async () => {
    await casos.ejecutar(operador);
    armada.abrir();
    await confirmar.abierta;
  });
  await Promise.race([armada.abierta, transaccion]);
  return { confirmar: confirmar.abrir, transaccion };
}

/** Cuántas sesiones de esta base esperan un candado de fila o de transacción. */
async function enEspera(): Promise<number> {
  const [fila] = await comoPropietario<{ n: number }>(
    `select count(*)::int as n from pg_stat_activity
      where datname = current_database() and wait_event_type = 'Lock'`,
    [],
  );
  return fila!.n;
}

describe('reabrir la carga mientras otra transacción arma la apertura', () => {
  it('espera a que se confirme y termina rechazada', async () => {
    const e = await carga.empresaConApertura(entorno, 'ctcargaconcurrente');
    // La apertura queda cancelada (reabrir) y sin armar (cerrar con Contabilidad apagada).
    carga.esperar(await carga.reabrir(e));
    await carga.apagar(entorno, e, 'contabilidad');
    carga.esperar(await carga.cerrar(e));
    await carga.encender(entorno, e, 'contabilidad');
    const armado = await armarSinConfirmar(e);
    let terminada = false;
    let reapertura: ReturnType<typeof carga.reabrir>;
    try {
      await carga.apagar(entorno, e, 'contabilidad');
      reapertura = carga.reabrir(e).then((respuesta) => {
        terminada = true;
        return respuesta;
      });
      await expect.poll(enEspera, { timeout: 10_000 }).toBeGreaterThan(0);
      expect(terminada).toBe(false);
    } finally {
      armado.confirmar();
      await armado.transaccion;
    }

    const respuesta = await reapertura;

    expect(carga.esperar(respuesta, 422).error.codigo).toBe('carga_con_apertura_armada');
  });
});
