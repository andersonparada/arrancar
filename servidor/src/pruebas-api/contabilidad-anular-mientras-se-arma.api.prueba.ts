/**
 * CT-ORI-h1: lo que se hace mientras otra transacción arma la apertura espera el candado y cuenta como posterior al
 * armado, aunque su evento sea anterior: lleva su partida.
 */
import { setTimeout as esperar } from 'node:timers/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { ArmarAperturas } from '../modulos/contabilidad/aplicacion/casos-uso/apertura/armar-aperturas.js';
import { CancelarAperturas } from '../modulos/contabilidad/aplicacion/casos-uso/apertura/cancelar-aperturas.js';
import { ArmarAperturasDelInicio } from '../modulos/contabilidad/aplicacion/casos-uso/inicio/armar-aperturas-del-inicio.js';
import { dependenciasDeApertura } from '../modulos/contabilidad/composicion/apertura.js';
import { CargaInicialEnMediador } from '../modulos/contabilidad/infraestructura/carga-inicial-en-mediador.js';
import { RepositorioIniciosDrizzle } from '../modulos/contabilidad/infraestructura/persistencia/repositorio-inicios.drizzle.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  comprar,
  descartar,
  exigir,
  prepararPuente,
  puente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
let lineaId: string;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'armandoypuente');
  // Registrada con la contabilidad ya iniciada: su alta tiene hecho. La compra previa queda para la apertura.
  ({ lineaId } = await comprar(p));
});

function compuerta() {
  let abrir!: () => void;
  const abierta = new Promise<void>((resolver) => (abrir = resolver));
  return { abrir, abierta };
}

/** Arma la apertura y retiene su transacción hasta que se abra `confirmar`. */
async function armarSinConfirmar() {
  const operador = await operadorDeLaCuenta(p.e.cuenta);
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const apertura = dependenciasDeApertura();
  const casos = new ArmarAperturasDelInicio({
    ...{ unidadDeTrabajo, auditoria, resueltas: apertura.resueltas },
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

describe('descartar una línea mientras otra transacción arma la apertura', () => {
  it('espera, cuenta como posterior y su partida salda la puente', async () => {
    const armado = await armarSinConfirmar();
    const descarte = descartar(p, lineaId);
    await esperar(500);
    armado.confirmar();
    await Promise.all([armado.transaccion, descarte]);
    // Queda solo la compra previa.
    expect(await puente(p)).toBe(1_000_000);
  });
});

describe('anular una compra registrada antes de iniciar la contabilidad', () => {
  it('su alta no tiene hecho y aun así la anulación la quita de la puente', async () => {
    const [fila] = await consultar<{ documento_id: string }>(
      'select documento_id from libro_de_compras.lineas_de_documento where id = $1',
      [p.lineaPrevia],
    );

    exigir(
      await p.e.cuenta.propietario.post(`/api/libro-de-compras/documentos/${fila!.documento_id}/anular`, {
        causa: 'fel_anulada_por_el_emisor',
        motivo: 'Anulada por el emisor',
      }),
    );

    expect(await puente(p)).toBe(0);
  });
});
