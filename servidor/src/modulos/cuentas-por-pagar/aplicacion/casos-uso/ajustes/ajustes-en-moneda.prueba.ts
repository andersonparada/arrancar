import { beforeEach, describe, expect, it } from 'vitest';
import {
  UnidadDeTrabajoEnMemoria,
  PublicadorEventosEnMemoria,
  AuditoriaEnMemoria,
  RelojFijo,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { DocumentoPorPagar } from '../../../dominio/documento-por-pagar.js';
import { AjustesEnMemoria, TopeFijo } from '../../../pruebas/dobles-de-ajustes.js';
import { ConsultasEnMemoria } from '../../../pruebas/dobles-de-acciones.js';
import { CargaInicialFija, documentoSembrado, FechasDeEntradaFijas } from '../../../pruebas/dobles-de-aplicaciones.js';
import { AplicacionesEnMemoria, DocumentosEnMemoria } from '../../../pruebas/dobles-de-documentos.js';
import { TiposDeCambioEnMemoria } from '../../../pruebas/dobles-de-moneda.js';
import { AjustarSaldo } from './ajustar-saldo.js';

const operador = operadorDePrueba();
let documentos: DocumentosEnMemoria;
let fechas: FechasDeEntradaFijas;
let tope: TopeFijo;
let tipos: TiposDeCambioEnMemoria;
let ajustar: AjustarSaldo;

beforeEach(() => {
  documentos = new DocumentosEnMemoria(new AplicacionesEnMemoria());
  fechas = new FechasDeEntradaFijas();
  tope = new TopeFijo();
  tipos = new TiposDeCambioEnMemoria();
  ajustar = new AjustarSaldo({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    documentos,
    consultas: new ConsultasEnMemoria(documentos),
    ajustes: new AjustesEnMemoria(documentos),
    cargaInicial: new CargaInicialFija(),
    fechasDeEntrada: fechas,
    topeDeDiferencia: tope,
    tiposDeCambio: tipos,
    auditoria: new AuditoriaEnMemoria(),
    publicadorEventos: new PublicadorEventosEnMemoria(),
    reloj: new RelojFijo('2026-06-01'),
  });
});

function nota(cambios: Partial<DocumentoPorPagar>): DocumentoPorPagar {
  const documento = documentoSembrado({
    tipo: 'nota_de_credito',
    totalCentavos: 5000,
    vencimiento: null,
    estado: 'registrado',
    ...cambios,
  });
  documentos.documentos.push(documento);
  fechas.recepciones.set(documento.id, '2026-03-10');
  return documento;
}

const pedido = (notaId: string, cambios: Record<string, unknown> = {}) => ({
  notaId,
  monto: '50.00',
  causa: 'no_recuperable',
  motivo: ' Cerró ',
  ...cambios,
});

describe('AjustarSaldo en moneda extranjera', () => {
  const enDolares = () => nota({ moneda: 'USD', totalCentavos: 5000 });

  it('pide confirmar el tipo anterior si falta la publicación de la fecha (U-2) y con la confirmación ajusta', async () => {
    tipos.tipos.set('USD', { referencia: '7.5', fechaDelTipo: '2026-05-29', motivoDelAnterior: 'falta_publicacion' });
    const origen = enDolares();

    await expect(ajustar.ejecutar(operador, pedido(origen.id, { monto: '10.00' }))).rejects.toMatchObject({
      codigo: 'tipo_de_cambio_anterior_sin_confirmar',
    });
    expect(documentos.ajustes).toHaveLength(0);

    await ajustar.ejecutar(operador, pedido(origen.id, { monto: '10.00', confirmarTipoAnterior: true }));
    expect(documentos.ajustes).toHaveLength(1);
  });

  it('si la empresa apagó la confirmación (U-2), usa el tipo anterior sin preguntar', async () => {
    tipos.tipos.set('USD', { referencia: '7.5', fechaDelTipo: '2026-05-29', motivoDelAnterior: 'falta_publicacion' });
    tipos.pedirConfirmacion = false;
    const origen = enDolares();

    await ajustar.ejecutar(operador, pedido(origen.id, { monto: '10.00' }));

    expect(documentos.ajustes).toHaveLength(1);
  });

  it('un fin de semana o un asueto no es «tipo anterior»: no pide confirmar', async () => {
    tipos.tipos.set('USD', { referencia: '7.5', fechaDelTipo: '2026-05-29', motivoDelAnterior: 'dia_sin_calculo' });
    const origen = enDolares();

    await ajustar.ejecutar(operador, pedido(origen.id, { monto: '10.00' }));

    expect(documentos.ajustes).toHaveLength(1);
  });

  it('el tope de la diferencia menor se compara con el equivalente en quetzales y el mensaje trae las dos cifras (U-1)', async () => {
    tipos.tipos.set('USD', { referencia: '7.64489' });
    tope.topeCentavos = 2500;
    const origen = enDolares();
    const menor = { causa: 'diferencia_menor' };

    await expect(ajustar.ejecutar(operador, pedido(origen.id, { ...menor, monto: '3.30' }))).rejects.toMatchObject({
      codigo: 'diferencia_menor_sobre_el_tope',
      message: expect.stringContaining('USD 3.30 = Q25.23 al tipo 7.64489; el máximo es Q25.00'),
    });
    await ajustar.ejecutar(operador, pedido(origen.id, { ...menor, monto: '3.27' }));
    expect(documentos.ajustes).toHaveLength(1);
  });

  it('si la empresa elige comparar en la moneda del documento, el tope no se convierte a quetzales', async () => {
    tipos.tipos.set('USD', { referencia: '7.64489' });
    tope.comparar = 'moneda_del_documento';
    tope.topeCentavos = 2500;
    const origen = enDolares();
    const menor = { causa: 'diferencia_menor' };

    await expect(ajustar.ejecutar(operador, pedido(origen.id, { ...menor, monto: '25.01' }))).rejects.toMatchObject({
      codigo: 'diferencia_menor_sobre_el_tope',
      message: expect.stringContaining('el máximo es USD 25.00'),
    });
    await ajustar.ejecutar(operador, pedido(origen.id, { ...menor, monto: '25.00' }));
    expect(documentos.ajustes).toHaveLength(1);
  });
});
