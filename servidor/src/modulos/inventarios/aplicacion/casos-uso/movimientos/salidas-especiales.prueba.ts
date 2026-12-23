import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { DocumentoInvalido, DocumentoYaAnulado } from '../../../dominio/errores-de-kardex.js';
import { EscenarioDeAjustes } from '../../../pruebas/escenario-de-ajustes.js';
import { ARTICULO, BODEGA } from '../../../pruebas/escenario-del-kardex.js';
import type { SolicitudDeSalidaEspecial } from '../../dto/documento.dto.js';
import { AnotarFelDeSalidaEspecial } from './anotar-fel-de-salida-especial.js';
import { RegistrarSalidaEspecial } from './registrar-salida-especial.js';

let e: EscenarioDeAjustes;

const AUTORIZACION = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

beforeEach(async () => {
  e = new EscenarioDeAjustes();
  await e.registrarEntrada();
  e.publicador.publicados.length = 0;
});

const salidaEspecial = (cambios: Partial<SolicitudDeSalidaEspecial> = {}): SolicitudDeSalidaEspecial => ({
  fecha: '2026-09-02',
  bodegaId: BODEGA,
  causa: 'retiro_del_dueno',
  soporte: 'Autorizado por el gerente',
  entregadoA: null,
  observaciones: null,
  serieFel: null,
  numeroFel: null,
  autorizacionFel: null,
  renglones: [{ articuloId: ARTICULO, loteId: null, cantidad: '10', unidadId: null, costoTotal: null }],
  ...cambios,
});

const registrar = (cambios: Partial<SolicitudDeSalidaEspecial> = {}) =>
  new RegistrarSalidaEspecial(e.dependenciasDeSalidasEspeciales).ejecutar(e.operador, salidaEspecial(cambios), e.vista);

describe('RegistrarSalidaEspecial', () => {
  it('saca la mercadería al costo del método, marca que requiere factura y avisa con el costo', async () => {
    const documento = await registrar();

    expect(documento).toMatchObject({
      clase: 'salida_especial',
      numero: 1,
      causa: 'retiro_del_dueno',
      destino: null,
      requiereFactura: true,
      costoTotal: '20.00',
    });
    expect(documento.avisos[0]).toContain('Q 20.00');
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(900_000n);
    expect(e.publicador.publicados[0]!.datos).toMatchObject({
      causa: 'retiro_del_dueno',
      requiereFactura: true,
      renglones: [{ costoCentavos: 2000 }],
    });
  });

  it('sin el permiso de costos ni el documento ni el aviso llevan montos', async () => {
    const caso = new RegistrarSalidaEspecial(e.dependenciasDeSalidasEspeciales);

    const documento = await caso.ejecutar(e.operador, salidaEspecial(), { verCostos: false, veTodasLasBodegas: true });

    expect(documento.costoTotal).toBeNull();
    expect(documento.avisos.join(' ')).not.toContain('Q 20');
    expect(documento.renglones[0]!.costoTotal).toBeNull();
  });

  it('la donación avisa de la posible exención y la muestra también requiere factura (V-7)', async () => {
    const donacion = await registrar({ causa: 'donacion' });
    const muestra = await registrar({ causa: 'muestra' });

    expect(donacion.avisos.join(' ')).toContain('pueden estar exentas del IVA');
    expect(muestra).toMatchObject({ requiereFactura: true });
    expect(muestra.avisos.join(' ')).toContain('se entrega gratis');
  });

  it('con un régimen sin débito no requiere factura ni avisa del IVA', async () => {
    e.fiscal.regimen = 'contribuyente_agropecuario';

    const documento = await registrar();

    expect(documento).toMatchObject({ requiereFactura: false, avisos: [] });
  });

  it('con el régimen del día del hecho: sin datos fiscales asume el general y lo avisa', async () => {
    e.fiscal.regimen = null;

    const documento = await registrar();

    expect(documento.requiereFactura).toBe(true);
    expect(documento.avisos[0]).toContain('régimen general');
  });

  it('puede anotar la FEL al guardar y la lleva el evento', async () => {
    const documento = await registrar({ serieFel: 'A', numeroFel: '555', autorizacionFel: AUTORIZACION });

    expect(documento).toMatchObject({ serieFel: 'A', numeroFel: '555', autorizacionFel: AUTORIZACION });
    expect(e.publicador.publicados[0]!.datos).toMatchObject({ numeroFel: '555', autorizacionFel: AUTORIZACION });
  });

  it('exige el soporte, rechaza la FEL a medias y no deja la existencia negativa', async () => {
    await expect(registrar({ soporte: ' ' })).rejects.toThrow(DocumentoInvalido);
    await expect(registrar({ numeroFel: '555' })).rejects.toThrow(DocumentoInvalido);
    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(1_000_000n);
  });
});

describe('AnotarFelDeSalidaEspecial', () => {
  const anotar = (documentoId: string, fel: { numeroFel: string | null; autorizacionFel: string | null }) =>
    new AnotarFelDeSalidaEspecial(e.dependencias).ejecutar(
      e.operador,
      { documentoId, serieFel: null, ...fel },
      e.vista,
    );

  it('anota la FEL después, la corrige y deja la auditoría con cómo estaba', async () => {
    const documento = await registrar();

    const anotado = await anotar(documento.id, { numeroFel: '777', autorizacionFel: AUTORIZACION });

    expect(anotado).toMatchObject({ numeroFel: '777', autorizacionFel: AUTORIZACION });
    const corregido = await anotar(documento.id, { numeroFel: '778', autorizacionFel: AUTORIZACION });
    expect(corregido.numeroFel).toBe('778');
    const auditadas = e.auditoria.entradas.filter((entrada) => entrada.accion === 'corregir');
    expect(auditadas.map((a) => a.recurso)).toEqual([
      'inventarios.salidas-especiales',
      'inventarios.salidas-especiales',
    ]);
    expect((auditadas[1]!.anterior as { numeroFel: string }).numeroFel).toBe('777');
  });

  it('vacía la FEL si no se manda nada', async () => {
    const documento = await registrar({ numeroFel: '1', autorizacionFel: AUTORIZACION });

    const vaciado = await anotar(documento.id, { numeroFel: null, autorizacionFel: null });

    expect(vaciado).toMatchObject({ numeroFel: null, autorizacionFel: null });
  });

  it('no anota la FEL de otra clase de documento ni de uno anulado', async () => {
    const entrada = [...e.kardex.documentosGuardados.values()].find((d) => d.clase === 'entrada_manual')!;
    await expect(anotar(entrada.id, { numeroFel: '1', autorizacionFel: AUTORIZACION })).rejects.toThrow(
      RecursoNoEncontrado,
    );
    const documento = await registrar();
    await e.anular('salida_especial', documento.id);

    await expect(anotar(documento.id, { numeroFel: '1', autorizacionFel: AUTORIZACION })).rejects.toThrow(
      DocumentoYaAnulado,
    );
  });
});

describe('anular una salida especial', () => {
  it('devuelve la existencia, deja la auditoría y publica la anulación', async () => {
    const documento = await registrar();

    await e.anular('salida_especial', documento.id, 'Se retiró otra cosa');

    expect(e.kardex.existenciaDe(BODEGA, ARTICULO)).toBe(1_000_000n);
    expect(e.auditoria.acciones()).toContain('inventarios.salidas-especiales:anular');
    expect(e.publicador.nombres()).toContain('inventarios.documento_anulado');
  });
});
