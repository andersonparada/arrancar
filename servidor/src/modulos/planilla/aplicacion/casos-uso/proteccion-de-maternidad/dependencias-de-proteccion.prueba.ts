import { describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ProteccionUsadaEnUnaTerminacion } from '../../../dominio/errores-de-proteccion-de-maternidad.js';
import { ProteccionDeMaternidad } from '../../../dominio/proteccion-de-maternidad.js';
import {
  copiaDe,
  exigirAutorizacionSinUso,
  exigirQueSigaProtegiendoLasTerminaciones,
  type DependenciasDeProteccion,
} from './dependencias-de-proteccion.js';

const AUTORIZACION = {
  juzgado: 'Juzgado Primero de Trabajo',
  expediente: '01234-2026-00001',
  fechaDeAutorizacion: '2026-11-20',
};

function registro(cambios: { autorizada?: boolean } = {}): ProteccionDeMaternidad {
  return ProteccionDeMaternidad.reconstruir({
    id: Identificador.nuevo(),
    empresaId: Identificador.nuevo(),
    trabajadorId: 'trabajador',
    relacionId: 'relacion',
    localidadId: 'localidad',
    grupoDePagoId: null,
    fechaDeAviso: '2026-06-01',
    fechaDeCertificacion: '2026-06-10',
    fechaProbableDeParto: '2026-11-01',
    fechaRealDeParto: null,
    fechaFinDeLactancia: null,
    fechaFinDeProteccion: null,
    autorizacion: cambios.autorizada ? AUTORIZACION : null,
    anuladaEn: null,
  });
}

/** Solo lo que estas funciones usan: las fechas de fin de las relaciones de la persona. */
const conTerminaciones = (...fechas: Array<string | null>): DependenciasDeProteccion =>
  ({ consultas: { relacionesDe: async () => fechas.map((fechaDeFin) => ({ fechaDeFin })) } }) as never;

describe('un registro usado en una terminación solo se alarga', () => {
  it('no deja acortar el cierre antes de la fecha de fin ya usada', async () => {
    const antes = registro();
    const despues = copiaDe(antes);
    despues.cerrar('2026-12-01');

    await expect(
      exigirQueSigaProtegiendoLasTerminaciones(conTerminaciones('2026-12-05'), { antes, despues }),
    ).rejects.toBeInstanceOf(ProteccionUsadaEnUnaTerminacion);
  });

  it('deja cerrar el mismo día o después, y cualquier cambio si la persona no tiene terminaciones', async () => {
    const antes = registro();
    const igual = copiaDe(antes);
    igual.cerrar('2026-12-05');
    const despues = copiaDe(antes);
    despues.cerrar('2026-12-01');

    await expect(
      exigirQueSigaProtegiendoLasTerminaciones(conTerminaciones('2026-12-05'), { antes, despues: igual }),
    ).resolves.toBeUndefined();
    await expect(
      exigirQueSigaProtegiendoLasTerminaciones(conTerminaciones(null), { antes, despues }),
    ).resolves.toBeUndefined();
  });

  it('una terminación que el registro no protegía (antes del aviso) no cuenta', async () => {
    const antes = registro();
    const despues = copiaDe(antes);
    despues.anular('2026-12-10T00:00:00Z');

    await expect(
      exigirQueSigaProtegiendoLasTerminaciones(conTerminaciones('2026-05-01'), { antes, despues }),
    ).resolves.toBeUndefined();
  });

  it('no deja anular un registro usado', async () => {
    const antes = registro();
    const despues = copiaDe(antes);
    despues.anular('2026-12-10T00:00:00Z');

    await expect(
      exigirQueSigaProtegiendoLasTerminaciones(conTerminaciones('2026-12-05'), { antes, despues }),
    ).rejects.toBeInstanceOf(ProteccionUsadaEnUnaTerminacion);
  });

  it('la autorización ya anotada no cambia si hubo una terminación; anotarla por primera vez sí', async () => {
    await expect(exigirAutorizacionSinUso(conTerminaciones('2026-12-05'), registro())).resolves.toBeUndefined();
    await expect(
      exigirAutorizacionSinUso(conTerminaciones('2026-12-05'), registro({ autorizada: true })),
    ).rejects.toBeInstanceOf(ProteccionUsadaEnUnaTerminacion);
    await expect(
      exigirAutorizacionSinUso(conTerminaciones(null), registro({ autorizada: true })),
    ).resolves.toBeUndefined();
  });
});
