import { DatabaseError } from 'pg';
import { describe, expect, it } from 'vitest';
import {
  CertificacionFelInmutable,
  OperacionOcupada,
  RecursoDuplicado,
  RecursoEnUso,
  RecursoNoEncontrado,
} from '../aplicacion/errores.js';
import { ReglaDeNegocioInfringida } from '../dominio/errores.js';
import { codigoDePostgres, interpretarErrorDePostgres } from './errores-de-postgres.js';

function errorDePostgres(
  codigo: string,
  restriccion?: string,
  mensaje = 'rechazado por la base de datos',
): DatabaseError {
  const error = new DatabaseError(mensaje, 0, 'error');
  error.code = codigo;
  error.constraint = restriccion;
  return error;
}

/** Así llega en realidad: Drizzle envuelve el error original en su propia excepción. */
function envueltoPorDrizzle(causa: Error): Error {
  return new Error('Failed query', { cause: causa });
}

describe('errores de PostgreSQL que en realidad son esperados', () => {
  it('un valor único repetido es un recurso duplicado, con mensaje propio si se conoce la restricción', () => {
    const error = interpretarErrorDePostgres(envueltoPorDrizzle(errorDePostgres('23505', 'usuarios_usuario_unico')));

    expect(error).toBeInstanceOf(RecursoDuplicado);
    expect(error).toMatchObject({ codigo: 'duplicado', message: 'Ese nombre de usuario ya está en uso.' });
  });

  it('el número de documento repetido marca el campo `numero`; los demás únicos no traen campo', () => {
    const repetido = interpretarErrorDePostgres(errorDePostgres('23505', 'documentos_numero_por_proveedor_unico'));
    const otro = interpretarErrorDePostgres(errorDePostgres('23505', 'usuarios_usuario_unico'));

    expect(repetido).toMatchObject({ detalles: { campo: 'numero' } });
    expect(otro?.detalles).toBeUndefined();
  });

  it('borrar algo que otros datos usan es un recurso en uso', () => {
    expect(interpretarErrorDePostgres(errorDePostgres('23503'))).toBeInstanceOf(RecursoEnUso);
  });

  it('la llave de los costos de Activos fijos a la línea del libro explica por qué no se elimina el documento', () => {
    const error = interpretarErrorDePostgres(errorDePostgres('23503', 'costos_linea_fk'));

    expect(error).toBeInstanceOf(RecursoEnUso);
    expect(error?.message).toContain('costos capitalizados en Activos fijos');
  });

  it('las llaves de moneda de Bancos explican que una cuenta con movimientos no cambia de moneda', () => {
    for (const llave of [
      'movimientos_cuenta_y_moneda_fk',
      'transferencias_origen_y_moneda_fk',
      'transferencias_destino_y_moneda_fk',
    ]) {
      const error = interpretarErrorDePostgres(errorDePostgres('23503', llave));

      expect(error).toBeInstanceOf(RecursoEnUso);
      expect(error?.message).toContain('no se puede cambiar su moneda');
    }
  });

  it('las llaves de los movimientos y documentos de Inventarios al libro explican que el documento se anula, no se elimina', () => {
    for (const llave of ['movimientos_linea_de_compra_fk', 'documentos_compra_fk']) {
      const error = interpretarErrorDePostgres(errorDePostgres('23503', llave));

      expect(error).toBeInstanceOf(RecursoEnUso);
      expect(error?.message).toContain('movimientos en Inventarios');
    }
  });

  it('las llaves de la contraseña y su documento dicen que deben coincidir también en la moneda', () => {
    for (const llave of ['contrasena_documentos_documento_fk', 'contrasena_documentos_contrasena_fk']) {
      const error = interpretarErrorDePostgres(errorDePostgres('23503', llave));

      expect(error).toBeInstanceOf(RecursoEnUso);
      expect(error?.message).toContain('misma moneda');
    }
  });

  it('un rango que se traslapa es una regla de negocio infringida, con mensaje propio si se conoce la restricción', () => {
    const error = interpretarErrorDePostgres(errorDePostgres('23P01', 'vigencias_de_combustible_sin_traslape'));

    expect(error).toBeInstanceOf(ReglaDeNegocioInfringida);
    expect(error).toMatchObject({
      codigo: 'traslape',
      message: 'Esa vigencia se traslapa con otra del mismo combustible.',
    });
    expect(interpretarErrorDePostgres(errorDePostgres('23P01'))).toMatchObject({ codigo: 'traslape' });
  });

  it('una espera de bloqueo agotada y un bloqueo en cruz son una operación ocupada, sin detalle de SQL', () => {
    for (const codigo of ['55P03', '40P01']) {
      const error = interpretarErrorDePostgres(
        errorDePostgres(codigo, undefined, 'canceling statement due to lock timeout'),
      );

      expect(error).toBeInstanceOf(OperacionOcupada);
      expect(error).toMatchObject({ codigo: 'operacion_ocupada', message: expect.not.stringContaining('lock') });
    }
  });

  it('una fila fuera del alcance (política RLS) se responde como no encontrada', () => {
    const mensaje = 'new row violates row-level security policy for table "empresas"';
    expect(interpretarErrorDePostgres(errorDePostgres('42501', undefined, mensaje))).toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });

  it('un privilegio negado es un error de programación: no se interpreta (sale como fallo inesperado)', () => {
    const mensaje = 'permission denied for table empresas';
    expect(interpretarErrorDePostgres(errorDePostgres('42501', undefined, mensaje))).toBeNull();
  });

  it('el disparador de las certificaciones FEL (AR002) es un conflicto, sin el texto de PostgreSQL', () => {
    const error = interpretarErrorDePostgres(errorDePostgres('AR002', undefined, 'certificacion_fel_inmutable'));

    expect(error).toBeInstanceOf(CertificacionFelInmutable);
    expect(error).toMatchObject({ codigo: 'certificacion_fel_inmutable' });
    expect(error?.message).not.toContain('certificacion_fel_inmutable');
  });

  it('los disparadores del origen protegido (AR011) traducen su código, con el mes en el mensaje', () => {
    const error = errorDePostgres('AR011', undefined, 'mes_en_la_apertura');
    error.detail = '12/2025';

    const traducido = interpretarErrorDePostgres(envueltoPorDrizzle(error));

    expect(traducido).toBeInstanceOf(ReglaDeNegocioInfringida);
    expect(traducido).toMatchObject({ codigo: 'mes_en_la_apertura' });
    expect(traducido?.message).toBe(
      'La depreciación de 12/2025 es anterior al inicio de la contabilidad y la apertura ya se armó, por eso el mes ' +
        'no se puede reabrir. Pida al contador que revise si la apertura la incluye. Si falta o hay una diferencia, ' +
        'la corrige con una partida de ajuste en el período abierto.',
    );
  });

  it('AR011 de un mes que la apertura ya incluye dice cómo corregirlo', () => {
    const error = errorDePostgres('AR011', undefined, 'mes_incluido_en_la_apertura');
    error.detail = '02/2026';

    const traducido = interpretarErrorDePostgres(error);

    expect(traducido).toMatchObject({ codigo: 'mes_incluido_en_la_apertura' });
    expect(traducido?.message).toBe(
      'La apertura de la contabilidad ya incluye la depreciación de 02/2026, por eso el mes no se puede reabrir. Para ' +
        'corregirla, con el módulo Contabilidad activo, reabra la carga inicial, corrija el mes en Activos fijos y vuelva ' +
        'a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, pida al contador una partida de ' +
        'ajuste en el período abierto.',
    );
  });

  it('AR011 de un movimiento que la apertura ya incluye trae su día y dice cómo corregirlo', () => {
    const error = errorDePostgres('AR011', undefined, 'movimiento_incluido_en_la_apertura');
    error.detail = '20/03/2026';

    const traducido = interpretarErrorDePostgres(envueltoPorDrizzle(error));

    expect(traducido).toMatchObject({ codigo: 'movimiento_incluido_en_la_apertura' });
    expect(traducido?.message).toBe(
      'La apertura de la contabilidad ya incluye este movimiento del 20/03/2026, por eso no se puede deshacer. Para ' +
        'corregirlo, con el módulo Contabilidad activo, reabra la carga inicial, corrija el activo en Activos fijos y ' +
        'vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, consulte al contador cómo ' +
        'corregirlo en el período abierto.',
    );
  });

  it('AR011 de un alta de origen que la apertura incluye manda al módulo que registró el activo', () => {
    const error = errorDePostgres('AR011', undefined, 'alta_incluida_en_la_apertura');
    error.detail = '10/04/2026';

    const traducido = interpretarErrorDePostgres(error);

    expect(traducido).toMatchObject({ codigo: 'alta_incluida_en_la_apertura' });
    expect(traducido?.message).toBe(
      'La apertura de la contabilidad ya incluye este activo del 10/04/2026, por eso no se puede deshacer su ' +
        'registro. Para corregirlo, con el módulo Contabilidad activo, reabra la carga inicial, corríjalo en el módulo ' +
        'que lo registró y vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, ' +
        'consulte al contador cómo corregirlo en el período abierto.',
    );
  });

  it('AR011 de un movimiento anterior al inicio sin apertura del módulo remite al contador', () => {
    const error = errorDePostgres('AR011', undefined, 'movimiento_en_la_apertura');
    error.detail = '05/04/2026';

    const traducido = interpretarErrorDePostgres(error);

    expect(traducido).toMatchObject({ codigo: 'movimiento_en_la_apertura' });
    expect(traducido?.message).toBe(
      'Este movimiento del 05/04/2026 es anterior al inicio de la contabilidad y la apertura ya se armó, por eso no ' +
        'se puede deshacer. Consulte al contador cómo corregirlo.',
    );
  });

  it('AR011 de reabrir la carga con la apertura armada dice cómo salir', () => {
    const traducido = interpretarErrorDePostgres(errorDePostgres('AR011', undefined, 'carga_con_apertura_armada'));

    expect(traducido).toMatchObject({ codigo: 'carga_con_apertura_armada' });
    expect(traducido?.message).toBe(
      'La contabilidad ya armó su apertura con los saldos de esta carga inicial y el módulo Contabilidad está ' +
        'apagado, por eso la carga no se puede reabrir. Pida al administrador de su cuenta que active Contabilidad, ' +
        'reabra la carga, corrija los saldos y vuelva a cerrarla. Después puede apagar el módulo de nuevo.',
    );
  });

  it.each(['documento_con_asignaciones', 'movimiento_con_asignaciones', 'linea_con_asignaciones'])(
    'AR011 %s dice que hay un costo asignado a un cultivo',
    (codigo) => {
      const traducido = interpretarErrorDePostgres(errorDePostgres('AR011', undefined, codigo));

      expect(traducido).toMatchObject({ codigo });
      expect(traducido?.message).toContain('pida activarlo al administrador de su cuenta');
      expect(traducido?.message).toContain('tiene un costo asignado a un cultivo');
    },
  );

  it('un código desconocido de AR011 (ni uno heredado de Object) da el mensaje general', () => {
    expect(interpretarErrorDePostgres(errorDePostgres('AR011', undefined, 'constructor'))).toMatchObject({
      codigo: 'origen_protegido',
    });
  });

  it.each(['asignaciones_linea_fk', 'asignaciones_movimiento_fk'])(
    'eliminar un origen con asignaciones (%s) da su propio mensaje',
    (llave) => {
      const error = interpretarErrorDePostgres(errorDePostgres('23503', llave));

      expect(error).toBeInstanceOf(RecursoEnUso);
      expect(error?.message).toContain('costos asignados a cultivos');
    },
  );

  it('un error de un disparador de otro tipo (preparar_empresa) sale como fallo inesperado, nunca como dato inválido', () => {
    const error = errorDePostgres('P0001', undefined, 'preparar_empresa: falta la caja directa');

    expect(interpretarErrorDePostgres(error)).toBeNull();
  });

  it('cualquier otro error no se interpreta', () => {
    expect(interpretarErrorDePostgres(errorDePostgres('42P01'))).toBeNull();
    expect(interpretarErrorDePostgres(new Error('otro fallo'))).toBeNull();
  });
});

describe('codigoDePostgres', () => {
  it('lee el código de la causa que envuelve Drizzle, sin tocar el mensaje', () => {
    const error = envueltoPorDrizzle(errorDePostgres('57014', undefined, 'select secreto where nit = $1'));

    expect(codigoDePostgres(error)).toBe('57014');
  });

  it('da null si el error no viene de la base de datos', () => {
    expect(codigoDePostgres(new Error('otro'))).toBeNull();
    expect(codigoDePostgres('texto')).toBeNull();
    expect(codigoDePostgres(undefined)).toBeNull();
  });
});
