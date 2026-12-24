/** Lo que delata que otro entró primero con la contraseña temporal. */
const SIN_CAMBIO_OBLIGATORIO =
  'Si al entrar después de este cambio no se le pide poner una contraseña nueva, alguien ya entró con la suya: ' +
  'cámbiela y avise.';

/** Los correos de cada cambio de contraseña que se avisa; los marcadores son `usuario` y `motivo`. */
export const PLANTILLAS = {
  recuperacion: {
    asunto: 'Soporte restableció una contraseña de su cuenta',
    mensaje:
      'Soporte restableció la contraseña del usuario {usuario}. Motivo anotado: {motivo}\n\n' +
      'Entre a la aplicación y revise el aviso. Si nadie de la empresa lo pidió, avise de inmediato a quien le ' +
      'instaló la aplicación.\n\n' +
      SIN_CAMBIO_OBLIGATORIO,
  },
  restablecida_por_la_empresa: {
    asunto: 'Se restableció su contraseña',
    mensaje:
      'Alguien con acceso total en su cuenta restableció la contraseña del usuario {usuario}. Motivo anotado: ' +
      '{motivo}\n\nSi usted no lo pidió, avise de inmediato a quien le instaló la aplicación.\n\n' +
      SIN_CAMBIO_OBLIGATORIO,
  },
  fin_del_alta: {
    asunto: 'Terminó el alta de su cuenta',
    mensaje:
      'El usuario {usuario} cambió la contraseña que le puso soporte y con eso terminó el alta. Desde ahora soporte ' +
      'no crea usuarios, no da permisos y solo puede restablecer la contraseña de quien tiene acceso total, con un ' +
      'aviso como este.\n\n' +
      'Las contraseñas de los demás usuarios dejaron de servir. Entre a la aplicación y revise que conozca a cada ' +
      'persona: no le ponga contraseña a quien no conozca, quítele el acceso.\n\n' +
      'Si cuando usted entró por primera vez no se le pidió poner una contraseña nueva, alguien ya había entrado con la suya. ' +
      'En ese caso, o si nadie de la empresa hizo este cambio, avise de inmediato a quien le instaló la aplicación.',
  },
} as const;
