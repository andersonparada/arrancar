import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RetencionRecibida } from '../../servicios/retenciones.api';
import {
  conMesDeclarado,
  datosDeConstancia,
  edicionDeConstanciaAbierta,
  sinEleccionDelMes,
} from './edicion-de-constancia';
import type { ReglasDelMes } from './mes-de-la-retencion';
import type { MesDeclarado } from './planes-del-mes';
import { conEleccion, erroresDelMes, preguntaDelMes } from './pregunta-del-mes';
import { retencionRecibida } from './retenciones.soporte';

beforeEach(() => setActivePinia(createPinia()));

const conFactura: ReglasDelMes = { privados: 'factura', sectorPublico: 'constancia' };
const conConstancia: ReglasDelMes = { privados: 'constancia', sectorPublico: 'factura' };
const deNoviembre = retencionRecibida({ fechaDelDocumento: '2026-11-28', monto: '180.00' });

const edicion = (fecha: string, reglas = conFactura, retenciones: RetencionRecibida[] = [deNoviembre]) => ({
  ...edicionDeConstanciaAbierta(retenciones, reglas),
  fecha,
});

function declarado(cambios: Partial<MesDeclarado> & { bloquea?: boolean } = {}): MesDeclarado {
  return {
    razon: 'elegir',
    retenciones: [
      {
        retencionId: 'r1',
        mesDeLaFactura: '2026-11-01',
        mesDeLaConstancia: '2026-12-01',
        mesDeLaRegla: '2026-11-01',
      },
    ],
    declarados: [{ periodo: '2026-11-01', bloquea: cambios.bloquea ?? false }],
    ...cambios,
  };
}

describe('cuando no hay que preguntar', () => {
  it('sin fecha, o con ISR, no dice nada', () => {
    expect(preguntaDelMes(edicion(''))).toBeNull();
    expect(preguntaDelMes({ ...edicion('2026-11-30'), impuesto: 'isr' })).toBeNull();
  });

  it('factura y constancia del mismo mes: solo dice en cuál, con cualquier opción', () => {
    for (const reglas of [conFactura, conConstancia]) {
      const pregunta = preguntaDelMes(edicion('2026-11-30', reglas));
      expect(pregunta?.texto).toBe('Se restará en la declaración de noviembre de 2026.');
      expect(pregunta?.opciones).toEqual([]);
      expect(pregunta?.notas).toEqual([]);
    }
  });
});

describe('meses distintos', () => {
  it('pregunta, con el de la regla marcado y sin pedir motivo', () => {
    const pregunta = preguntaDelMes(edicion('2026-12-12'));
    expect(pregunta?.texto).toBe(
      '¿En qué mes resta esta retención? La factura es de noviembre y la constancia, de diciembre.',
    );
    expect(pregunta?.marcada).toBe('factura');
    expect(pregunta?.opciones[0]?.texto).toBe(
      'Noviembre, el mes de la factura. Es el que pide la ley. Si la SAT la tiene en diciembre, guarde la constancia por si le preguntan.',
    );
    expect(pregunta?.notas[0]).toContain('no la reste dos veces');
    expect(pregunta?.motivo.visible).toBe(false);
    expect(preguntaDelMes(edicion('2026-12-12', conConstancia))?.marcada).toBe('constancia');
  });

  it('al Estado le explica el mes de la constancia', () => {
    const alEstado = retencionRecibida({ regla: 'iva_sector_publico', fechaDelDocumento: '2027-02-10' });
    const pregunta = preguntaDelMes(edicion('2027-05-18', conFactura, [alEstado]));
    expect(pregunta?.marcada).toBe('constancia');
    expect(pregunta?.opciones[1]?.texto).toContain('retiene al tramitar el pago');
  });

  it('escoger la otra pide motivo y se manda; volver a la de la regla manda nada', () => {
    const otra = conEleccion(edicion('2026-12-12'), 'constancia');
    expect(preguntaDelMes(otra)?.motivo).toEqual({ visible: true, obligatorio: true });
    expect(erroresDelMes(otra)).toHaveProperty('motivoDelPeriodo');
    expect(datosDeConstancia(otra).mesElegido).toBe('constancia');
    expect(datosDeConstancia(conEleccion(otra, 'factura')).mesElegido).toBeNull();
  });

  it('si la opción de la empresa no llegó, no marca ninguna y pide elegir', () => {
    const sinOpcion = edicion('2026-12-12', { privados: null, sectorPublico: null });
    expect(preguntaDelMes(sinOpcion)?.marcada).toBeNull();
    expect(erroresDelMes(sinOpcion).mesElegido).toBeDefined();
  });

  it('facturas de varios meses: cada una en el suyo, con el monto por mes', () => {
    const varias = [
      retencionRecibida({ id: 'a', fechaDelDocumento: '2027-03-05', monto: '1800.00' }),
      retencionRecibida({ id: 'b', fechaDelDocumento: '2027-04-08', monto: '900.00' }),
    ];
    const pregunta = preguntaDelMes(edicion('2027-04-30', conFactura, varias));
    expect(pregunta?.texto).toContain('Esta constancia cubre facturas de marzo y abril.');
    expect(pregunta?.texto).toMatch(/marzo Q\s*1,800\.00 y abril Q\s*900\.00/);
    expect(pregunta?.opciones.map((opcion) => opcion.valor)).toEqual(['factura', 'constancia']);
    expect(pregunta?.opciones[1]?.texto).toMatch(/Q\s*2,700\.00/);
  });
});

describe('otro mes', () => {
  it('no deja antes del mes de la factura y avisa si no es ninguno de los dos', () => {
    const antes = { ...conEleccion(edicion('2026-12-12'), 'otro'), periodo: '2026-10' };
    expect(erroresDelMes(antes).periodoDeAplicacion).toBe(
      'No puede restarla antes del mes de la factura (noviembre de 2026).',
    );
    const enero = { ...antes, periodo: '2027-01' };
    expect(preguntaDelMes(enero)?.notas.join(' ')).toContain('Enero de 2027 no es el mes de la factura');
  });
});

describe('el mes que toca está declarado', () => {
  const conDeclarado = (cambios = {}) => conMesDeclarado(edicion('2026-12-12'), declarado(cambios));

  it('no marca ninguna y obliga a elegir', () => {
    const pregunta = preguntaDelMes(conDeclarado());
    expect(pregunta?.texto).toBe('Noviembre ya está declarado. ¿Qué va a hacer?');
    expect(pregunta?.marcada).toBeNull();
    expect(pregunta?.opciones[0]?.texto).toContain('Restarla en noviembre y rectificar.');
    expect(pregunta?.opciones[1]?.texto).toBe('Restarla en diciembre, sin tocar noviembre. Escriba por qué.');
    expect(erroresDelMes(conDeclarado()).mesElegido).toBeDefined();
  });

  it('rectificar se manda sin motivo y avisa de los meses siguientes', () => {
    const rectifica = conEleccion(conDeclarado(), 'factura');
    expect(erroresDelMes(rectifica)).toEqual({});
    expect(datosDeConstancia(rectifica)).toMatchObject({ mesElegido: 'factura', motivoDelPeriodo: null });
    expect(preguntaDelMes(rectifica)?.notas.join(' ')).toContain('rectifique también los meses que siguen');
  });

  it('no rectificar sugiere el motivo, que se quita al volver', () => {
    const otro = conEleccion(conDeclarado(), 'constancia');
    expect(otro.motivoDelPeriodo).toBe('Noviembre ya estaba declarado cuando llegó la constancia.');
    expect(conEleccion(otro, 'factura').motivoDelPeriodo).toBe('');
  });

  it('con el control encendido, rectificar pide reabrir y no se puede escoger', () => {
    const pregunta = preguntaDelMes(conDeclarado({ bloquea: true }));
    expect(pregunta?.opciones[0]).toMatchObject({ deshabilitada: true });
    expect(pregunta?.opciones[0]?.texto).toBe(
      'Para restarla en noviembre, primero reabra ese mes. La constancia todavía no se guarda.',
    );
    expect(pregunta?.hayBloqueados).toBe(true);
  });

  it('con los dos meses declarados pregunta cuál se rectifica', () => {
    const dos = conDeclarado({
      declarados: [
        { periodo: '2026-11-01', bloquea: false },
        { periodo: '2026-12-01', bloquea: false },
      ],
    });
    expect(preguntaDelMes(dos)?.texto).toContain('Noviembre y diciembre ya están declarados.');
    expect(preguntaDelMes(dos)?.marcada).toBeNull();
  });

  it('cambiar la fecha borra la elección, el motivo y lo declarado', () => {
    const limpia = sinEleccionDelMes(conEleccion(conDeclarado(), 'constancia'));
    expect(limpia).toMatchObject({ eleccion: null, motivoDelPeriodo: '', declarado: null });
  });
});

describe('saldo inicial', () => {
  it('propone el mes de la constancia y avisa', () => {
    const saldo = retencionRecibida({ origen: 'saldo_inicial', documentoId: null, fechaDelDocumento: '2026-12-15' });
    const pregunta = preguntaDelMes(edicion('2027-01-20', conFactura, [saldo]));
    expect(pregunta?.marcada).toBe('constancia');
    expect(pregunta?.notas.join(' ')).toContain('documento de 12/2026, anterior a la fecha de inicio');
  });
});
