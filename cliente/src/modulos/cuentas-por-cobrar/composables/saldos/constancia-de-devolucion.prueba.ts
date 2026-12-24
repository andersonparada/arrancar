import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ConstanciaDeDevolucion } from '../../servicios/tipos-de-saldos';
import { datosDeLaConstancia } from './constancia-de-devolucion';

const hoja = {
  fecha: '2026-12-23',
  clienteNombre: 'Distribuidora Quiroa',
  nombreDelClienteEsElActual: false,
  monto: '10.00',
  montoEnLetras: 'Diez quetzales con 00/100',
  medio: 'efectivo',
  referencia: null,
  motivo: 'Pagó de más',
  registradaPorNombre: 'Rosa Pérez',
  entregadoPor: null,
  autorizadoPor: 'Rosa Pérez',
  laHizoElDueno: true,
  recibidoPor: 'Juan Quiroa',
} as ConstanciaDeDevolucion;

const valorDe = (datos: ReturnType<typeof datosDeLaConstancia>, etiqueta: string) =>
  datos.find((dato) => dato.etiqueta === etiqueta)?.valor;

describe('los datos de la constancia de devolución', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice que la hizo el dueño y no repite a quien la registró si fue quien entregó', () => {
    const datos = datosDeLaConstancia(hoja);
    expect(valorDe(datos, 'Entregó el dinero')).toBe('Rosa Pérez');
    expect(valorDe(datos, 'Autorizó')).toBe('Rosa Pérez (dueño, sin otra persona)');
    expect(valorDe(datos, 'Registró')).toBeUndefined();
    expect(valorDe(datos, 'Referencia')).toBeUndefined();
  });

  it('con otra persona entregando salen las dos, y avisa si el nombre es el de hoy', () => {
    const datos = datosDeLaConstancia({ ...hoja, entregadoPor: 'Luis', nombreDelClienteEsElActual: true });
    expect(valorDe(datos, 'Entregó el dinero')).toBe('Luis');
    expect(valorDe(datos, 'Registró')).toBe('Rosa Pérez');
    expect(valorDe(datos, 'Cliente')).toContain('nombre actual');
  });
});
