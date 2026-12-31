import { describe, expect, it } from 'vitest';
import type { DatosDelPdfDeRecibos } from '../../aplicacion/dto/impresion.dto.js';
import { armarConstancia, LEYENDA_DE_LA_CONSTANCIA } from '../../aplicacion/impresion/constancia-de-liquidacion.js';
import { computoDePrueba, lineaDeVacaciones } from '../../pruebas/constancia-de-prueba.soporte.js';
import { POLITICA_POR_OMISION, reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import { armarCertificado } from '../../aplicacion/impresion/certificado-de-trabajo.js';
import { GeneradorPdfkitDeCertificado } from './generador-pdfkit-de-certificado.js';
import { GeneradorPdfkitDeRecibos } from './generador-pdfkit-de-recibos.js';
import { paginasDelPdf } from '../../../core/impresion/pdf/texto-del-pdf.soporte.js';

const generador = new GeneradorPdfkitDeRecibos();
const recibo = reciboDePrueba({ periodoDesde: '2026-12-27', lineas: [lineaDeVacaciones()] });
const planillas = [{ tipo: 'complementaria' as const, numero: 10, anio: 2026 }];

const pedido = (computos = [computoDePrueba()]): DatosDelPdfDeRecibos => ({
  empresa: { nombre: 'Finca Las Tres Ceibas', nit: null },
  planilla: {
    numero: 16,
    anio: 2026,
    desde: '2026-12-27',
    hasta: '2026-12-27',
    fechaDePago: '2026-12-28',
    estado: 'aprobada',
    tipo: 'finiquito',
    grupo: 'Semanal de la finca',
  },
  recibos: [recibo],
  politica: POLITICA_POR_OMISION,
  constancia: { computos, pagaron: { [recibo.id]: planillas }, emisiones: {} },
});

/** Todo lo leído del PDF en una sola línea, como lo lee una persona. */
const leido = (paginas: string[][]): string => paginas.flat().join(' ').replace(/\s+/g, ' ');

describe('el texto del PDF de una constancia completa (QA-10)', () => {
  it('trae enteras las notas y la leyenda, con suspensión, saldo inicial y días adelantados, en una página', async () => {
    const paginas = paginasDelPdf(await generador.generar(pedido()));
    const texto = leido(paginas);
    const { notas } = armarConstancia(recibo, {
      computos: [computoDePrueba()],
      fechaDeFin: '2026-12-27',
      ordinaria: null,
      planillas,
    });

    for (const frase of [...notas, LEYENDA_DE_LA_CONSTANCIA]) expect(texto).toContain(frase);
    expect(texto).toContain('A pagar: Q 254.94.');
    expect(texto).toContain('5 días de vacaciones ya gozados por adelantado');
    expect(texto).toContain('21 fueron de suspensión');
    expect(texto).toContain('se pagan en la planilla complementaria 10/2026.');
    expect(texto).not.toContain('…');
    expect(paginas).toHaveLength(1);
  });

  it('el nombre largo del patrono sale entero en quien se firma', async () => {
    const nombre = 'Sociedad Agropecuaria La Esperanza de las Tres Ceibas del Pacífico, Sociedad Anónima';

    const paginas = paginasDelPdf(await generador.generar({ ...pedido(), empresa: { nombre, nit: null } }));

    expect(leido(paginas)).toContain('Tres Ceibas del');
    expect(leido(paginas)).toContain('Sociedad Anónima');
    expect(leido(paginas)).not.toContain('…');
  });

  it('la reimpresión dice entera la fecha de la emisión original', async () => {
    const base = pedido();
    const emitida = { version: 4, reimpresionDe: '2026-12-10', ordinaria: null, planillas };
    const constancia = { ...base.constancia!, emisiones: { [recibo.id]: emitida } };

    const paginas = paginasDelPdf(await generador.generar({ ...base, constancia }));

    expect(leido(paginas)).toContain('Reimpresión, copia de la constancia emitida el 10-12-2026');
    expect(leido(paginas)).not.toContain('…');
  });

  it('si no cabe sigue en otra página, sin perder texto ni separar la leyenda de la firma', async () => {
    const muchos = Array.from({ length: 14 }, () => computoDePrueba());

    const paginas = paginasDelPdf(await generador.generar(pedido(muchos)));

    expect(paginas.length).toBeGreaterThan(1);
    expect(leido(paginas)).not.toContain('…');
    const laDeLaFirma = paginas.find((renglones) => renglones.includes('Firma o huella del trabajador'))!;
    expect(leido([laDeLaFirma])).toContain(LEYENDA_DE_LA_CONSTANCIA);
  });

  it('un recibo con una nota y una leyenda largas las lleva enteras y en una página', async () => {
    const leyenda = `Recibí conforme. ${'Esta es una frase larga de la leyenda. '.repeat(6)}Fin de la leyenda.`;
    const base = pedido();
    const datos = {
      ...base,
      constancia: undefined,
      politica: { ...POLITICA_POR_OMISION, leyendaDeConformidad: leyenda },
    };

    const paginas = paginasDelPdf(await generador.generar(datos));

    expect(leido(paginas)).toContain(leyenda);
    expect(paginas).toHaveLength(1);
  });
});

describe('el certificado de trabajo entrega enteras las frases largas (QA-10)', () => {
  it('la causa y lo que el trabajador pidió que conste salen completos', async () => {
    const conducta =
      'Cumplió su horario y cuidó las herramientas que se le dieron durante toda la relación de trabajo.';
    const certificado = armarCertificado(
      {
        trabajador: { nombre: 'Ana Pérez', codigo: 'T-001' },
        fechaDeInicio: '2026-01-05',
        antiguedadDesde: '2026-01-05',
        fechaDeFin: '2026-12-27',
        claseDeTrabajo: 'manual',
        nombreDelPuesto: 'Jornalero de campo',
        ultimoPeriodo: null,
        causaDeFin: 'despido_indirecto',
      },
      { conducta, causa: true },
    );
    const pdf = await new GeneradorPdfkitDeCertificado().generar({
      empresa: {
        nombre: 'Sociedad Agropecuaria y Forestal La Esperanza de las Tres Ceibas del Pacífico, Sociedad Anónima',
        nit: null,
      },
      trabajador: { nombre: 'Ana Pérez', codigo: 'T-001' },
      certificado,
    });

    const texto = leido(paginasDelPdf(pdf));

    expect(texto).toContain('que invocó causa imputable al patrono (CT arts. 79 y 80)');
    expect(texto).toContain('toda la relación de trabajo.');
    expect(texto).toContain('del Pacífico, Sociedad Anónima NIT: sin NIT');
    expect(texto).not.toContain('…');
  });
});
