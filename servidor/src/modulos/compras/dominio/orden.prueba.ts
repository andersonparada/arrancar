import { describe, expect, it } from 'vitest';
import { OrdenInvalida, OrdenNoEditable } from './errores.js';
import { accionesDe, Orden, type DatosDeOrden } from './orden.js';

const datos: DatosDeOrden = {
  proveedorId: 'p',
  fecha: '2027-03-01',
  fechaEsperada: null,
  localidadId: null,
  departamentoId: null,
  moneda: 'GTQ',
  tipoDeCambioPactado: null,
  condiciones: null,
  observaciones: null,
};
const montos = { totalConIva: 100, totalEnQuetzales: 100, tipoDeCambioOficial: '1' };
const hecho = { usuarioId: 'u', en: new Date(), motivo: ' Ya no se espera ' };
const nueva = () => Orden.crear({ empresaId: 'e', cuentaId: 'c', datos, montos });
const enviar = (orden: Orden) => orden.enviar({ numero: 7, anio: 0, en: new Date(), montos });

describe('los estados de una orden', () => {
  it('nace en borrador sin número y ahí se corrige sin subir de versión', () => {
    const orden = nueva();
    orden.corregir({ ...datos, observaciones: 'x' }, montos);

    expect(orden.instantanea()).toMatchObject({ estado: 'borrador', numero: null, version: 1 });
    expect(() => orden.exigirEliminable()).not.toThrow();
  });

  it('al enviarla queda vigente con número, y cada corrección sube la versión', () => {
    const orden = nueva();
    enviar(orden);
    orden.corregir(datos, montos);

    expect(orden.instantanea()).toMatchObject({ estado: 'vigente', numero: 7, version: 2 });
    expect(() => orden.exigirEliminable()).toThrow(OrdenNoEditable);
    expect(() => enviar(orden)).toThrow(OrdenNoEditable);
  });

  it('cada escritura sube la revisión, aunque la versión no cambie', () => {
    const orden = nueva();
    orden.corregir(datos, montos);
    enviar(orden);
    expect(orden.instantanea()).toMatchObject({ version: 1, revision: 3 });
    orden.anular(hecho);

    expect(orden.instantanea().revision).toBe(4);
  });

  it('solo lo vigente se cierra, con motivo recortado', () => {
    const orden = nueva();
    expect(() => orden.cerrar(hecho)).toThrow(OrdenNoEditable);
    enviar(orden);
    orden.cerrar(hecho);

    expect(orden.instantanea().cierre?.motivo).toBe('Ya no se espera');
    expect(() => orden.anular(hecho)).toThrow(OrdenNoEditable);
    expect(() => orden.corregir(datos, montos)).toThrow(OrdenNoEditable);
  });

  it('anular pide motivo, y lo anulado no vuelve', () => {
    const orden = nueva();
    expect(() => orden.anular({ ...hecho, motivo: ' ' })).toThrow(OrdenInvalida);
    orden.anular(hecho);

    expect(() => orden.anular(hecho)).toThrow(OrdenNoEditable);
  });

  it('la fecha esperada no es anterior a la de la orden', () => {
    const mala = { ...datos, fechaEsperada: '2027-02-28' };

    expect(() => Orden.crear({ empresaId: 'e', cuentaId: 'c', datos: mala, montos })).toThrow(OrdenInvalida);
  });
});

describe('lo que se le puede hacer a una orden', () => {
  it('un borrador se envía o elimina; lo vigente se comparte y se cierra; lo anulado ya no cambia', () => {
    expect(accionesDe({ estado: 'borrador', numero: null })).toMatchObject({ enviar: true, eliminar: true });
    expect(accionesDe({ estado: 'vigente', numero: 3 })).toMatchObject({
      compartir: true,
      cerrar: true,
      enviar: false,
    });
    expect(Object.values(accionesDe({ estado: 'anulada', numero: 3 })).some(Boolean)).toBe(false);
  });
});
