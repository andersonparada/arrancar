import { describe, expect, it } from 'vitest';
import {
  ACCIONES_SOLICITABLES,
  REGLAS_DE_ACCION,
} from '../../../../../servidor/src/modulos/cuentas-por-cobrar/dominio/acciones-autorizables';
import { puedeSerUsted, type AccionQueSeAutoriza } from './autoaprobacion';

describe('dónde la pantalla ofrece escribir los datos propios', () => {
  it('es justo donde el servidor deja autoaprobar', () => {
    const delServidor = ACCIONES_SOLICITABLES.filter((accion) => !REGLAS_DE_ACCION[accion].soloOtraPersona);
    // Se preguntan todas, también las que la pantalla todavía no pide: una nueva de «solo otra persona» no se escapa.
    const deLaPantalla = ACCIONES_SOLICITABLES.filter((accion) => puedeSerUsted(accion as AccionQueSeAutoriza));

    expect(deLaPantalla).toEqual(delServidor);
  });
});
