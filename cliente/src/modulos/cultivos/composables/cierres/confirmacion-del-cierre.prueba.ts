import { describe, expect, it } from 'vitest';
import type { PropuestaDeCierre } from '../../servicios/cierres.api';
import {
  faltaParaConfirmar,
  llaveDeLaSolicitud,
  propuestaVigente,
  type EstadoDeLaConfirmacion,
} from './confirmacion-del-cierre';
import { cierreNuevo } from './edicion-de-cierre';

const propuesta: PropuestaDeCierre = {
  ...{ fecha: '2026-12-20', fechaSugerida: null, diferencia: null, ajustado: null, deterioro: null },
  ...{ ajustesDeRenta: [], preciosDeReferencia: [], avisos: [], rechazoDeFecha: null, diasParaDevengoAntiguo: 90 },
};

/** Una propuesta calculada con lo que está escrito y sin recálculos pendientes. */
function alDia(): EstadoDeLaConfirmacion {
  const edicion = cierreNuevo('2026-12-20');
  return { edicion, propuesta, calculadaPara: llaveDeLaSolicitud(edicion), ocupado: false };
}

describe('cuándo se puede confirmar el cierre', () => {
  it('con la propuesta calculada para lo escrito y sin recálculo en camino, sí', () => {
    expect(propuestaVigente(alDia())).toBe(true);
    expect(faltaParaConfirmar(alDia())).toBeNull();
  });

  it('mientras hay un recálculo esperando o en curso, no', () => {
    const estado = { ...alDia(), ocupado: true };
    expect(propuestaVigente(estado)).toBe(false);
    expect(faltaParaConfirmar(estado)).toMatch(/Espere/);
  });

  it('si lo escrito cambió después de calcular (fecha, precio o ajuste), no', () => {
    const estado = alDia();
    estado.edicion.modo = 'ultima_cosecha';
    expect(propuestaVigente(estado)).toBe(false);
    const conPrecio = alDia();
    conPrecio.edicion.precios = { a1: '1.50' };
    expect(propuestaVigente(conPrecio)).toBe(false);
  });

  it('sin propuesta no hay nada que confirmar', () => {
    expect(propuestaVigente({ ...alDia(), propuesta: null })).toBe(false);
    expect(faltaParaConfirmar({ ...alDia(), propuesta: null })).toBe('Espere a que se calcule el cierre.');
  });

  it('la baja de la renta sin motivo se revisa contra lo escrito ahora, no contra lo anterior', () => {
    const ajuste = {
      ...{
        contratoId: 'k1',
        numeroDeContrato: 1,
        arrendante: 'Pérez',
        articuloId: 'a1',
        articuloNombre: 'Maíz',
        unidad: 'quintal',
      },
      ...{ sentido: 'devengar' as const, cantidad: '10.0000', cantidadPropuesta: '10.0000', valorUnitario: null },
      ...{ monto: null, motivo: null, mesDelUltimoDevengo: null, porcentaje: '10', precioPropuesto: null },
    };
    const estado = { ...alDia(), propuesta: { ...propuesta, ajustesDeRenta: [ajuste] } };
    estado.edicion.ajustes = { k1: { cantidad: '4', valorUnitario: '', motivo: '' } };
    estado.calculadaPara = llaveDeLaSolicitud(estado.edicion);

    expect(faltaParaConfirmar(estado)).toMatch(/motivo/);
    estado.edicion.ajustes.k1 = { cantidad: '4', valorUnitario: '', motivo: 'Aceptó menos' };
    expect(faltaParaConfirmar(estado)).toMatch(/Espere/);
    estado.calculadaPara = llaveDeLaSolicitud(estado.edicion);
    expect(faltaParaConfirmar(estado)).toBeNull();
  });
});
