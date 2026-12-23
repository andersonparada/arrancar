/**
 * CT-ORI-d: la apertura trae las compras de activos que al inicio seguían sin capitalizar y la puente se salda con lo
 * que se capitaliza después. Las pruebas van en orden y comparten la empresa: cada caso mide lo que mueve la vista
 * previa antes de armar la apertura y, después, lo que mueve el mayor.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/contabilidad.contratos.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  anularCosto,
  armar,
  cambioDeLaPuente,
  capitalizarLinea,
  comprar,
  CORTE,
  descartar,
  devolver,
  DICIEMBRE,
  exigir,
  notaDeCredito,
  prepararPuente,
  puente,
  puenteEnLaPrevia,
  vistaPrevia,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;
const lineas = {} as Record<'entera' | 'parcial' | 'conNota' | 'nota' | 'devuelta' | 'control' | 'anulada', string>;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'puenteactivos');
});

/** Lo que el caso mueve en la línea de la puente de la vista previa. */
async function enLaPrevia(hacer: () => Promise<unknown>): Promise<number> {
  const antes = await puenteEnLaPrevia(p);
  await hacer();
  return (await puenteEnLaPrevia(p)) - antes;
}

describe('antes de armar: qué entra en la línea de la puente', () => {
  it('entra la compra sin capitalizar y, de la capitalizada en parte, lo que falta', async () => {
    lineas.entera = p.lineaPrevia;
    expect(await puenteEnLaPrevia(p)).toBe(1_000_000);
    expect(
      await enLaPrevia(async () => {
        lineas.parcial = (await comprar(p)).lineaId;
        await capitalizarLinea(p, { lineaId: lineas.parcial, monto: '4000.00', instante: DICIEMBRE });
      }),
    ).toBe(600_000);
  });

  it('la nota de crédito pendiente resta; una nota sin marca no entra', async () => {
    expect(
      await enLaPrevia(async () => {
        const factura = await comprar(p);
        lineas.conNota = factura.lineaId;
        lineas.nota = await notaDeCredito(p, factura.documentoId);
      }),
    ).toBe(800_000);
    expect(
      await enLaPrevia(async () => {
        const factura = await comprar(p);
        await capitalizarLinea(p, { lineaId: factura.lineaId, monto: '10000.00', instante: DICIEMBRE });
        await notaDeCredito(p, factura.documentoId, { marcada: false });
      }),
    ).toBe(0);
  });

  it('la descartada antes del inicio no entra; la descartada después y la devuelta antes, sí', async () => {
    expect(await enLaPrevia(async () => descartar(p, (await comprar(p)).lineaId, DICIEMBRE))).toBe(0);
    expect(await enLaPrevia(async () => descartar(p, (await comprar(p)).lineaId))).toBe(1_000_000);
    expect(
      await enLaPrevia(async () => {
        lineas.devuelta = (await comprar(p)).lineaId;
        await descartar(p, lineas.devuelta, DICIEMBRE);
        expect((await devolver(p, lineas.devuelta, DICIEMBRE)).estado).toBeLessThan(300);
        await comoPropietario(
          'update activos_fijos.descartes_de_lineas set devuelto_en = $2 where linea_de_documento_id = $1',
          [lineas.devuelta, DICIEMBRE],
        );
      }),
    ).toBe(1_000_000);
  });

  it('el bien de control de diciembre no entra; el de enero, sí', async () => {
    const control = async (instante?: string) => {
      const { lineaId } = await comprar(p);
      await capitalizarLinea(p, { lineaId, monto: '10000.00', tipoDeRegistro: 'bien_de_control', instante });
    };

    expect(await enLaPrevia(() => control(DICIEMBRE))).toBe(0);
    expect(await enLaPrevia(() => control())).toBe(1_000_000);
  });

  it('el costo de diciembre anulado en enero deja la apertura igual y la puente con su saldo', async () => {
    const antes = await puente(p);

    const cambio = await enLaPrevia(async () => {
      lineas.anulada = (await comprar(p)).lineaId;
      const { costoId } = await capitalizarLinea(p, {
        lineaId: lineas.anulada,
        monto: '10000.00',
        instante: DICIEMBRE,
      });
      await anularCosto(p, costoId);
    });

    expect(cambio).toBe(0);
    expect((await puente(p)) - antes).toBe(1_000_000);
  });

  it('con el documento anulado antes de armar, la línea de ese costo es acreedora', async () => {
    const cambio = await enLaPrevia(async () => {
      const factura = await comprar(p);
      const { costoId } = await capitalizarLinea(p, {
        lineaId: factura.lineaId,
        monto: '10000.00',
        instante: DICIEMBRE,
      });
      await anularCosto(p, costoId);
      const ruta = `/api/libro-de-compras/documentos/${factura.documentoId}/anular`;
      exigir(
        await p.e.cuenta.propietario.post(ruta, {
          causa: 'fel_anulada_por_el_emisor',
          motivo: 'Anulada por el emisor',
        }),
      );
    });

    expect(cambio).toBe(-1_000_000);
  });

  it('la factura de enero llevada a una mejora de diciembre es acreedora y la salda su partida', async () => {
    const { lineaId: base } = await comprar(p);
    const { activoId } = await capitalizarLinea(p, { lineaId: base, monto: '10000.00', instante: DICIEMBRE });
    const uso = { fechaDeInicioDeUso: '2025-12-15', porcentajeFiscal: '20.00', vidaUtilContableMeses: 60 };
    exigir(await p.e.cuenta.propietario.post(`/api/activos-fijos/activos/${activoId}/poner-en-uso`, uso));
    const antes = await puente(p);

    const cambio = await enLaPrevia(async () => {
      const { lineaId } = await comprar(p, { fecha: '2026-01-04' });
      const mejora = {
        ...{ activoId, clase: 'mejora', fecha: '2025-12-28', descripcion: 'Carrocería' },
        lineas: [{ lineaId, monto: '10000.00' }],
      };
      exigir(await p.e.cuenta.propietario.post('/api/activos-fijos/mejoras', mejora), 201);
    });

    expect(cambio).toBe(-1_000_000);
    expect((await puente(p)) - antes).toBe(1_000_000);
  });

  it('el costo capitalizado el 31 de diciembre a las 21:00 de Guatemala cuenta en diciembre', async () => {
    const instante = '2026-01-01T03:00:00.000Z';

    const cambio = await enLaPrevia(async () => {
      const { lineaId } = await comprar(p);
      await capitalizarLinea(p, { lineaId, monto: '10000.00', instante });
    });

    expect(cambio).toBe(0);
  });

  it('avisa las compras y las notas por separado', async () => {
    const modulo = await vistaPrevia(p);

    expect(modulo?.pendientes).toContain(
      'Hay 6 compras de activos sin capitalizar antes del inicio, por Q 56,000.00. También hay 1 nota de crédito sin ' +
        'aplicar, por Q 2,000.00.',
    );
  });
});

describe('la apertura armada y lo que se capitaliza después', () => {
  let alArmar: number;

  beforeAll(async () => {
    const previa = await puenteEnLaPrevia(p);
    const antes = await puente(p);
    exigir(await armar(p));
    alArmar = (await puente(p)) - antes;
    expect(alArmar).toBe(previa);
  });

  it('cada compra pendiente se salda al capitalizarla', async () => {
    const capitalizado = (lineaId: string, monto: string) =>
      cambioDeLaPuente(p, () => capitalizarLinea(p, { lineaId, monto }));

    expect(await capitalizado(lineas.entera, '10000.00')).toBe(-1_000_000);
    expect(await capitalizado(lineas.parcial, '6000.00')).toBe(-600_000);
    expect(await capitalizado(lineas.devuelta, '10000.00')).toBe(-1_000_000);
    const conNota = await cambioDeLaPuente(p, async () => {
      const { activoId } = await capitalizarLinea(p, { lineaId: lineas.conNota, monto: '10000.00' });
      await capitalizarLinea(p, { lineaId: lineas.nota, monto: '-2000.00', activoId });
    });
    expect(conNota).toBe(-800_000);
  });

  it('queda solo lo que no lleva partida: la descartada en enero, el bien de control y el costo anulado', async () => {
    expect(await puente(p)).toBe(3_000_000);
  });

  it('la cuadratura no informa la puente', async () => {
    const operador = await operadorDeLaCuenta(p.e.cuenta);
    const respuestas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', {
        fecha: CORTE,
        proposito: 'cuadratura',
      }),
    );
    const deActivos = respuestas.find(({ modulo }) => modulo === 'activos-fijos')!.respuesta;

    expect(deActivos.lineas.map(({ rol }) => rol)).not.toContain('puente_compras_de_activos');
  });
});
