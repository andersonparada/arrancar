import { describe, expect, it } from 'vitest';
import type { FichaDeContrato } from '../../servicios/contratos.api';
import { ajustarRentaALaClase, contratoNuevo, edicionDeContrato, exigeRenta, llevaRenta } from './edicion-de-contrato';
import { cambioDeContrato, solicitudDeContrato } from './envio-de-contrato';

const ficha: FichaDeContrato = {
  id: 'c-1',
  numero: 3,
  anioDeNumero: 2026,
  localidadId: 'loc-1',
  localidadNombre: 'Finca El Carmen',
  clase: 'arrendamiento',
  lado: 'recibido',
  contraparteId: 'ter-1',
  contraparte: 'Inversiones Alfa',
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2028-12-31',
  prorrogaAutomatica: true,
  formaDeRenta: 'dinero',
  periodicidad: 'mensual',
  montoPorPeriodo: '1500.00',
  moneda: 'GTQ',
  montoIncluyeIva: true,
  cantidadPorPeriodo: null,
  unidadDeEspecie: null,
  porcentajeDeCosecha: null,
  producto: null,
  articuloId: null,
  articuloNombre: null,
  unidadDeEspecieId: null,
  unidadDeEspecieNombre: null,
  diaDeVencimiento: 5,
  mesesDeRentaAnticipada: 2,
  iusiACargoDe: 'arrendatario',
  tipoDeDocumento: 'documento_privado',
  documento: null,
  inscrito: false,
  fechaDeInscripcion: null,
  datosDeInscripcion: null,
  estado: 'vigente',
  fechaDeTerminacion: null,
  motivoDeTerminacion: null,
  anuladoEn: null,
  motivoDeAnulacion: null,
  observaciones: null,
  archivoId: null,
  parcelas: [{ parcelaId: 'p-1', codigo: 'P-1', nombre: 'Potrero 1', superficieM2: '2500.00' }],
  debeInscribirse: false,
  divisiones: [],
  avisos: [],
  notas: [],
};

describe('formulario de contrato', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    const cambio = cambioDeContrato(edicionDeContrato(ficha));

    expect(cambio).toMatchObject({
      localidadId: 'loc-1',
      clase: 'arrendamiento',
      lado: 'recibido',
      contraparteId: 'ter-1',
      fechaDeFin: '2028-12-31',
      formaDeRenta: 'dinero',
      montoPorPeriodo: '1500.00',
      moneda: 'GTQ',
      montoIncluyeIva: true,
      diaDeVencimiento: 5,
      mesesDeRentaAnticipada: 2,
      documento: null,
      parcelas: [{ parcelaId: 'p-1', superficieM2: '2500.00' }],
    });
  });

  it('un contrato nuevo empieza como un arrendamiento recibido en dinero, con las parcelas que vengan elegidas', () => {
    const nuevo = contratoNuevo({ localidadId: 'loc-9', parcelaIds: ['p-9'] });

    expect(nuevo).toMatchObject({ id: null, clase: 'arrendamiento', lado: 'recibido', formaDeRenta: 'dinero' });
    expect(nuevo.localidadId).toBe('loc-9');
    expect(nuevo.parcelas).toEqual([{ parcelaId: 'p-9', superficieM2: '' }]);
  });

  it('manda solo lo de la forma de renta elegida y deja lo demás nulo', () => {
    const edicion = { ...contratoNuevo(), formaDeRenta: 'especie_cantidad' as const, montoPorPeriodo: '900' };
    edicion.cantidadPorPeriodo = '40';
    edicion.unidadDeEspecie = 'quintales';
    edicion.producto = 'maíz';

    expect(cambioDeContrato(edicion)).toMatchObject({
      formaDeRenta: 'especie_cantidad',
      cantidadPorPeriodo: '40',
      unidadDeEspecie: 'quintales',
      producto: 'maíz',
      montoPorPeriodo: null,
      moneda: null,
      montoIncluyeIva: null,
      porcentajeDeCosecha: null,
    });
  });

  it('un comodato no manda renta aunque el formulario la tuviera escrita', () => {
    const edicion = { ...contratoNuevo(), clase: 'comodato' as const, montoPorPeriodo: '500' };

    expect(cambioDeContrato(edicion)).toMatchObject({
      formaDeRenta: null,
      periodicidad: null,
      montoPorPeriodo: null,
      mesesDeRentaAnticipada: 0,
    });
  });

  it('sin inscribir no manda fecha ni número de inscripción', () => {
    const edicion = {
      ...contratoNuevo(),
      inscrito: false,
      fechaDeInscripcion: '2026-02-01',
      datosDeInscripcion: 'A-1',
    };

    expect(cambioDeContrato(edicion)).toMatchObject({ fechaDeInscripcion: null, datosDeInscripcion: null });
  });

  it('el uso cedido solo se pide en los contratos otorgados', () => {
    const recibido = { ...contratoNuevo(), lado: 'recibido' as const, abrirUsoCedido: true };
    const otorgado = { ...contratoNuevo(), lado: 'otorgado' as const, abrirUsoCedido: true };

    expect(solicitudDeContrato(recibido).abrirUsoCedido).toBe(false);
    expect(solicitudDeContrato(otorgado).abrirUsoCedido).toBe(true);
  });
});

describe('la renta según la clase', () => {
  it('el comodato no lleva renta; el arrendamiento y la aparcería la exigen', () => {
    expect(llevaRenta('comodato')).toBe(false);
    expect(llevaRenta('usufructo')).toBe(true);
    expect(exigeRenta('arrendamiento')).toBe(true);
    expect(exigeRenta('aparceria')).toBe(true);
    expect(exigeRenta('usufructo')).toBe(false);
  });

  it('al pasar a comodato se limpia la renta, y al volver a arrendamiento se propone dinero cada mes', () => {
    const edicion = contratoNuevo();
    edicion.clase = 'comodato';
    ajustarRentaALaClase(edicion);
    expect(edicion.formaDeRenta).toBeNull();

    edicion.clase = 'arrendamiento';
    ajustarRentaALaClase(edicion);
    expect(edicion.formaDeRenta).toBe('dinero');
    expect(edicion.periodicidad).toBe('mensual');
  });

  it('un usufructo gratuito se queda sin renta', () => {
    const edicion = { ...contratoNuevo(), clase: 'usufructo' as const, formaDeRenta: null, periodicidad: null };
    ajustarRentaALaClase(edicion);

    expect(edicion.formaDeRenta).toBeNull();
  });
});

describe('un contrato importado con producto y unidad de Inventarios', () => {
  const importado: FichaDeContrato = {
    ...ficha,
    formaDeRenta: 'especie_cantidad',
    periodicidad: 'anual',
    montoPorPeriodo: null,
    moneda: null,
    montoIncluyeIva: null,
    cantidadPorPeriodo: '12.000',
    unidadDeEspecie: 'Quintal',
    producto: 'maíz',
    articuloId: 'art-1',
    articuloNombre: 'Maíz blanco',
    unidadDeEspecieId: 'uni-1',
    unidadDeEspecieNombre: 'Quintal',
  };

  it('al editarlo en pantalla no se le quitan', () => {
    const edicion = { ...edicionDeContrato(importado), observaciones: 'Se anotó el papel' };

    expect(cambioDeContrato(edicion)).toMatchObject({
      articuloId: 'art-1',
      unidadDeEspecieId: 'uni-1',
      unidadDeEspecie: 'Quintal',
    });
  });

  it('en porcentaje conserva el producto; en dinero o sin renta no manda nada de Inventarios', () => {
    const porcentaje = { ...edicionDeContrato(importado), formaDeRenta: 'especie_porcentaje' as const };
    const dinero = { ...edicionDeContrato(importado), formaDeRenta: 'dinero' as const };

    expect(cambioDeContrato(porcentaje)).toMatchObject({ articuloId: 'art-1', unidadDeEspecieId: null });
    expect(cambioDeContrato(dinero)).toMatchObject({ articuloId: null, unidadDeEspecieId: null });
  });
});
