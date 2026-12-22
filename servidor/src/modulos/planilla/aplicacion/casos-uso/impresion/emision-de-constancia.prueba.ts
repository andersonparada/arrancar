import { beforeEach, describe, expect, it } from 'vitest';
import type { ContextoEmpresa } from '../../../../core/compartido/aplicacion/contexto-empresa.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  GeneradorDePdfEnMemoria,
  PoliticaDeImpresionFija,
  RecibosParaImprimirEnMemoria,
  reciboDePrueba,
} from '../../../pruebas/dobles-de-impresion.js';
import { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import { GruposDePagoEnMemoria } from '../../../pruebas/dobles-de-grupos-de-pago.js';
import type { PlanillaDto } from '../../dto/planilla.dto.js';
import type { CitaDeLaOrdinaria } from '../../dto/impresion.dto.js';
import type { EmisionDeConstancia } from '../../puertos/puertos-de-impresion.js';
import type { DependenciasDeImpresion } from './dependencias-de-impresion.js';
import { GenerarConstanciasDeLiquidacion } from './generar-constancias-de-liquidacion.js';

/**
 * La emisión de la constancia (§26.2, condiciones b y c; §34, tercera revisión): una impresión cuenta solo si el PDF se
 * generó y la ordinaria citada queda congelada en la primera emisión.
 */
const operador = operadorDePrueba();
const solicitud = { planillaId: 'finiquito-1', vista: { verMontos: true } };

let impresiones: Map<string, EmisionDeConstancia>;
let auditoria: AuditoriaEnMemoria;
let generador: GeneradorDePdfEnMemoria;
let ordinariasAprobadas: unknown[];
let dependencias: DependenciasDeImpresion;

/** Una unidad de trabajo que deshace lo escrito en memoria cuando el trabajo falla, como la transacción real. */
class UnidadQueDeshace extends UnidadDeTrabajoEnMemoria {
  override async ejecutar<R>(contexto: ContextoEmpresa, trabajo: () => Promise<R>): Promise<R> {
    const guardadas = new Map(impresiones);
    const entradas = auditoria.entradas.length;
    try {
      return await super.ejecutar(contexto, trabajo);
    } catch (error) {
      impresiones = guardadas;
      auditoria.entradas.splice(entradas);
      throw error;
    }
  }
}

const planilla = (): PlanillaDto =>
  ({
    id: 'finiquito-1',
    numero: 7,
    anio: 2026,
    estado: 'aprobada',
    tipo: 'finiquito',
    grupoDePagoId: '',
  }) as PlanillaDto;

const imprimir = () => new GenerarConstanciasDeLiquidacion(dependencias).ejecutar(operador, solicitud);

beforeEach(async () => {
  const grupos = new GruposDePagoEnMemoria();
  const grupo = GrupoDePago.crear(Identificador.desde(operador.empresaId), {
    codigo: 'G-1',
    nombre: 'Semanal del campo',
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  await grupos.agregar(grupo);
  impresiones = new Map();
  auditoria = new AuditoriaEnMemoria();
  generador = new GeneradorDePdfEnMemoria();
  ordinariasAprobadas = [{ ...planilla(), tipo: 'ordinaria', numero: 3, desde: '2026-06-01', hasta: '2026-06-30' }];
  dependencias = {
    unidadDeTrabajo: new UnidadQueDeshace(),
    consultas: {
      obtener: async () => ({ ...planilla(), grupoDePagoId: grupo.id.valor }),
      listar: async () => ordinariasAprobadas,
    } as never,
    grupos,
    impresion: new RecibosParaImprimirEnMemoria([reciboDePrueba({ periodoDesde: '2026-06-10' })]),
    politicas: new PoliticaDeImpresionFija(),
    empresa: { datos: async () => ({ nombre: 'Finca', nit: null }) },
    generador,
    excel: { escribirVarias: async () => Buffer.from('xlsx') },
    computos: { computosDeFiniquito: async () => [] },
    auditoria,
    emisiones: {
      registrarImpresion: async (reciboId, versionActual, ordinaria: CitaDeLaOrdinaria | null) => {
        const previa = impresiones.get(reciboId);
        const emision = previa
          ? { ...previa, impresiones: previa.impresiones + 1 }
          : { versionDelTexto: versionActual, primeraEmision: '2026-12-10', impresiones: 1, ordinaria };
        impresiones.set(reciboId, emision);
        return emision;
      },
    },
  };
});

describe('la ordinaria citada se congela en la primera emisión', () => {
  it('el original cita la que cubre la fecha de fin y la copia repite esa aunque después se anule', async () => {
    await imprimir();
    ordinariasAprobadas = [];
    await imprimir();

    const [original, copia] = generador.pedidos.map((pedido) => pedido.constancia?.emisiones['recibo-1']);
    expect(original?.ordinaria).toEqual({ numero: 3, anio: 2026 });
    expect(copia).toEqual({ version: 2, reimpresionDe: '2026-12-10', ordinaria: { numero: 3, anio: 2026 } });
  });

  it('si no había ordinaria que cubriera la fecha, el original no cita ninguna y la copia tampoco', async () => {
    ordinariasAprobadas = [];
    await imprimir();
    ordinariasAprobadas = [{ ...planilla(), tipo: 'ordinaria', numero: 3, desde: '2026-06-01', hasta: '2026-06-30' }];
    await imprimir();

    expect(generador.pedidos.map((pedido) => pedido.constancia?.emisiones['recibo-1']?.ordinaria)).toEqual([
      null,
      null,
    ]);
  });
});

describe('si el generador falla, la impresión no cuenta (§26.2, condición b)', () => {
  it('no sube impresiones, no deja auditoría y la siguiente sale como original con su fecha', async () => {
    const generar = generador.generar.bind(generador);
    generador.generar = async () => Promise.reject(new Error('cola llena'));

    await expect(imprimir()).rejects.toThrow('cola llena');

    expect(impresiones.size).toBe(0);
    expect(auditoria.entradas).toHaveLength(0);
    generador.generar = generar;
    await imprimir();
    expect(generador.pedidos[0]?.constancia?.emisiones['recibo-1']).toMatchObject({ reimpresionDe: null });
    expect(impresiones.get('recibo-1')).toMatchObject({ impresiones: 1, primeraEmision: '2026-12-10' });
    expect(auditoria.entradas).toHaveLength(1);
  });

  it('si la descarga se corta con el PDF ya generado, ese fue el original y lo siguiente es reimpresión', async () => {
    await imprimir();
    await imprimir();

    expect(impresiones.get('recibo-1')?.impresiones).toBe(2);
    expect(generador.pedidos[1]?.constancia?.emisiones['recibo-1']?.reimpresionDe).toBe('2026-12-10');
  });
});
