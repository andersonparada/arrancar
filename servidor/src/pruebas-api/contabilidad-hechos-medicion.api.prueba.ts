/**
 * Medición de R-3 (diseño de Contabilidad §14): lo que cuesta contabilizar una importación grande. Publica 1,000 documentos (5,000 con `MEDICION_DOCUMENTOS`)
 * del libro, cada uno por separado y dentro de una sola transacción (como una importación desde Excel), y mide cuánto tarda
 * Contabilidad en armar sus partidas. Si pasara de lo aceptable, la importación difiere la contabilización al reproceso.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { DocumentoRegistrado } from '../modulos/libro-de-compras/dominio/eventos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, haceDias } from './soporte/escenario-de-documentos.js';
import { prepararEscenarioDeHechos, type EscenarioDeHechos } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
/** 1,000 en la suite; para la medición completa de R-3: `MEDICION_DOCUMENTOS=5000`. */
const DOCUMENTOS = Number(process.env.MEDICION_DOCUMENTOS ?? 1000);
/** Tope generoso: la medición real se imprime; esto solo avisa si se dispara. */
const TOPE_EN_SEGUNDOS = 300;
let escenario: EscenarioDeHechos;

beforeAll(async () => {
  escenario = await prepararEscenarioDeHechos(entorno, 'hechosmedicion');
}, 60_000);

function documento(fecha: string): DocumentoRegistrado {
  return new DocumentoRegistrado({
    documentoId: crypto.randomUUID(),
    tipo: 'factura',
    proveedorId: escenario.proveedorId,
    documentoAfectadoId: null,
    fechaEmision: fecha,
    totalCentavos: 112_000,
    retencionesCentavos: 0,
    tieneActivoFijo: false,
    empresaId: escenario.cuenta.empresaId,
    destino: 'cuentas-por-pagar',
    fechaDeEfecto: fecha,
    periodoDelLibro: `${fecha.slice(0, 7)}-01`,
    regimenIva: 'general',
    regimenIsr: 'utilidades',
    serie: 'M',
    numero: String(Math.random()),
    nitEmisor: '576937K',
    lineas: [
      {
        numero: 1,
        conceptoId: escenario.conceptoId,
        tipo: 'bien',
        esActivoFijo: false,
        esCombustible: false,
        baseCentavos: 100_000,
        ivaCentavos: 12_000,
        ivaNoAcreditableCentavos: 0,
        idpCentavos: 0,
        exentoCentavos: 0,
        otrosImpuestosCentavos: 0,
        totalCentavos: 112_000,
      },
    ],
    retenciones: [],
    documentoAfectado: null,
  });
}

describe('medición: importar documentos en una sola transacción', () => {
  it('contabiliza todos en una sola transacción dentro de lo aceptable', async () => {
    const { unidadDeTrabajo, publicadorDeEventos } = dependenciasCompartidas();
    const [usuario] = await consultar<{ id: string }>('select id from core.usuarios where usuario = $1', [
      escenario.cuenta.usuario,
    ]);
    const contexto = {
      cuentaId: escenario.cuenta.cuentaId,
      empresaId: escenario.cuenta.empresaId,
      usuarioId: usuario!.id,
    };
    const fecha = haceDias(3);
    const inicio = performance.now();

    await unidadDeTrabajo.ejecutar(contexto, async () => {
      for (let i = 0; i < DOCUMENTOS; i += 1) await publicadorDeEventos.publicar([documento(fecha)]);
    });

    const segundos = (performance.now() - inicio) / 1000;
    console.warn(
      `MEDICIÓN R-3: ${DOCUMENTOS} documentos en ${segundos.toFixed(1)} s (${((segundos / DOCUMENTOS) * 1000).toFixed(1)} ms cada uno)`,
    );
    const [cuenta] = await consultar<{ total: string }>(
      `select count(*)::text as total from contabilidad.partidas where empresa_id = $1 and tipo = 'automatica'`,
      [escenario.cuenta.empresaId],
    );
    expect(Number(cuenta!.total)).toBe(DOCUMENTOS);
    expect(segundos).toBeLessThan(TOPE_EN_SEGUNDOS);
  }, 600_000);
});
