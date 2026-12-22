import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CONCEPTOS_DE_LEY } from '../../../dominio/conceptos-de-ley.js';
import { datosDeEjemplo } from '../../../dominio/conceptos-de-ejemplo.soporte.js';
import {
  AfectacionDeSistema,
  ConceptoDeSistema,
  ConceptoEnUso,
  ConceptoInvalido,
  DemasiadosConceptos,
  FormulaConCiclo,
} from '../../../dominio/errores-de-concepto.js';
import { NATURALEZAS } from '../../../dominio/naturalezas.js';
import { ConceptosEnMemoria } from '../../../pruebas/dobles-de-conceptos.js';
import type { ConceptoDto } from '../../dto/concepto.dto.js';
import { AjustarAfectaciones } from './ajustar-afectaciones.js';
import { CrearConcepto } from './crear-concepto.js';
import { EditarConcepto } from './editar-concepto.js';
import { EliminarConcepto } from './eliminar-concepto.js';
import { ListarConceptos } from './listar-conceptos.js';
import { ObtenerConcepto } from './obtener-concepto.js';

const operador = operadorDePrueba();
const SIN_IGSS = { ...NATURALEZAS.bonificacion_voluntaria.afectaciones, afectaSeguridadSocial: false };
const MOTIVO = 'Acuerdo especial con el sindicato de la finca';

let auditoria: AuditoriaEnMemoria;

function casosDeUso() {
  const registros = new ConceptosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    auditoria,
  };
  return {
    listar: new ListarConceptos(dependencias),
    obtener: new ObtenerConcepto(dependencias),
    crear: new CrearConcepto(dependencias),
    editar: new EditarConcepto(dependencias),
    ajustar: new AjustarAfectaciones(dependencias),
    eliminar: new EliminarConcepto(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

const deLey = async (clave: string): Promise<ConceptoDto> =>
  (await casos.listar.ejecutar(operador)).find((concepto) => concepto.claveDeSistema === clave)!;

/** Lo que el formulario reenvía de un concepto que ya existe. */
const aSolicitud = (dto: ConceptoDto) => ({
  codigo: dto.codigo,
  nombre: dto.nombre,
  nombreEnRecibo: dto.nombreEnRecibo,
  tipo: dto.tipo,
  naturaleza: dto.naturaleza,
  formaDeCalculo: dto.formaDeCalculo,
  referenciaDeProductividad: dto.referenciaDeProductividad,
  valor: dto.valor,
  proporcional: dto.proporcional,
  baseDePorcentaje: dto.baseDePorcentaje,
  conceptosBaseIds: dto.conceptosBaseIds,
  unidad: dto.unidad,
  formulaTexto: dto.formulaTexto,
  ordenEnRecibo: dto.ordenEnRecibo,
  imprimir: dto.imprimir,
  activo: dto.activo,
});

describe('conceptos', () => {
  it('la primera vez siembra los conceptos de ley, sin repetirlos después', async () => {
    const primera = await casos.listar.ejecutar(operador);
    const segunda = await casos.listar.ejecutar(operador);

    expect(primera).toHaveLength(CONCEPTOS_DE_LEY.length);
    expect(segunda).toEqual(primera);
    expect(primera.every((concepto) => concepto.claveDeSistema !== null)).toBe(true);
  });

  it('el concepto de ley trae las afectaciones de su naturaleza', async () => {
    expect(await deLey('bonificacion_incentivo')).toMatchObject({
      afectaSeguridadSocial: false,
      afectaIsr: true,
      afectaIndemnizacion: false,
    });
  });

  it('crear un concepto siembra antes los de ley y copia las afectaciones de su naturaleza', async () => {
    const creado = await casos.crear.ejecutar(operador, datosDeEjemplo());

    expect(creado).toMatchObject({ claveDeSistema: null, afectaSeguridadSocial: true, afectacionesAjustadas: false });
    expect(await casos.listar.ejecutar(operador)).toHaveLength(CONCEPTOS_DE_LEY.length + 1);
  });

  it('avisa si no existe', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });

  it('respeta el tope de conceptos por empresa', async () => {
    await casos.listar.ejecutar(operador);
    const tope = 300 - CONCEPTOS_DE_LEY.length;
    for (let i = 0; i < tope; i++) {
      await casos.crear.ejecutar(operador, datosDeEjemplo({ codigo: `C${i}`, nombre: `Concepto ${i}` }));
    }

    await expect(casos.crear.ejecutar(operador, datosDeEjemplo())).rejects.toThrow(DemasiadosConceptos);
  });

  describe('base que suma conceptos', () => {
    const porcentaje = (bases: string[], cambios = {}) =>
      datosDeEjemplo({
        codigo: 'COMISION_15',
        nombre: 'Comisión 15 %',
        formaDeCalculo: 'porcentaje',
        baseDePorcentaje: 'conceptos',
        conceptosBaseIds: bases,
        valor: '15',
        ...cambios,
      });

    it('suma los conceptos elegidos', async () => {
      const sueldo = await deLey('sueldo_ordinario');

      const creado = await casos.crear.ejecutar(operador, porcentaje([sueldo.id]));

      expect(creado.conceptosBaseIds).toEqual([sueldo.id]);
    });

    it('rechaza un concepto que no existe', async () => {
      await expect(casos.crear.ejecutar(operador, porcentaje([randomUUID()]))).rejects.toThrow(ConceptoInvalido);
    });

    it('rechaza un ciclo entre conceptos', async () => {
      const sueldo = await deLey('sueldo_ordinario');
      const a = await casos.crear.ejecutar(operador, porcentaje([sueldo.id]));
      const b = await casos.crear.ejecutar(
        operador,
        porcentaje([a.id], { codigo: 'OTRA_COM', nombre: 'Otra comisión' }),
      );

      const cerrar = casos.editar.ejecutar(operador, {
        conceptoId: a.id,
        solicitud: { ...aSolicitud(a), conceptosBaseIds: [b.id] },
      });

      await expect(cerrar).rejects.toThrow(FormulaConCiclo);
    });

    it('un concepto que sirve de base no se elimina', async () => {
      const base = await casos.crear.ejecutar(operador, datosDeEjemplo());
      await casos.crear.ejecutar(operador, porcentaje([base.id]));

      await expect(casos.eliminar.ejecutar(operador, base.id)).rejects.toThrow(ConceptoEnUso);
    });
  });

  describe('editar', () => {
    it('cambia lo escrito y deja la corrección en la auditoría con el antes y el después', async () => {
      const creado = await casos.crear.ejecutar(operador, datosDeEjemplo());

      const editado = await casos.editar.ejecutar(operador, {
        conceptoId: creado.id,
        solicitud: { ...aSolicitud(creado), valor: '150' },
      });

      expect(editado.valor).toBe('150.0000');
      expect(auditoria.acciones()).toEqual(['planilla.conceptos:corregir']);
      expect(auditoria.entradas[0]!.anterior).toEqual({ antes: creado, despues: editado });
    });

    it('al inactivarlo y reactivarlo queda cada cambio en la auditoría', async () => {
      const creado = await casos.crear.ejecutar(operador, datosDeEjemplo());

      await casos.editar.ejecutar(operador, {
        conceptoId: creado.id,
        solicitud: { ...aSolicitud(creado), activo: false },
      });
      await casos.editar.ejecutar(operador, {
        conceptoId: creado.id,
        solicitud: { ...aSolicitud(creado), activo: true },
      });

      expect(auditoria.acciones()).toEqual(['planilla.conceptos:inactivar', 'planilla.conceptos:reactivar']);
    });

    it('un concepto de sistema cambia su nombre pero no su naturaleza', async () => {
      const jornal = await deLey('jornal');

      const renombrado = await casos.editar.ejecutar(operador, {
        conceptoId: jornal.id,
        solicitud: { ...aSolicitud(jornal), nombre: 'Jornal diario' },
      });
      const cambiarNaturaleza = casos.editar.ejecutar(operador, {
        conceptoId: jornal.id,
        solicitud: { ...aSolicitud(jornal), naturaleza: 'comision' },
      });

      expect(renombrado.nombre).toBe('Jornal diario');
      await expect(cambiarNaturaleza).rejects.toThrow(ConceptoDeSistema);
    });
  });

  describe('ajustar afectaciones', () => {
    it('queda ajustado con su motivo, con advertencia si se quita el IGSS, y en la auditoría', async () => {
      const creado = await casos.crear.ejecutar(operador, datosDeEjemplo());

      const ajustado = await casos.ajustar.ejecutar(operador, {
        conceptoId: creado.id,
        solicitud: { afectaciones: SIN_IGSS, motivo: MOTIVO },
      });

      expect(ajustado).toMatchObject({
        afectaSeguridadSocial: false,
        afectacionesAjustadas: true,
        motivoDeAjuste: MOTIVO,
      });
      expect(ajustado.advertencias[0]).toContain('Acuerdo 1421, art. 4');
      expect(auditoria.entradas).toEqual([
        {
          recurso: 'planilla.conceptos',
          registroId: creado.id,
          accion: 'corregir',
          anterior: { antes: creado, despues: ajustado },
          motivo: MOTIVO,
        },
      ]);
    });

    it('sin motivo suficiente o en un concepto de sistema se rechaza', async () => {
      const creado = await casos.crear.ejecutar(operador, datosDeEjemplo());
      const jornal = await deLey('jornal');

      await expect(
        casos.ajustar.ejecutar(operador, {
          conceptoId: creado.id,
          solicitud: { afectaciones: SIN_IGSS, motivo: 'corto' },
        }),
      ).rejects.toThrow(ConceptoInvalido);
      await expect(
        casos.ajustar.ejecutar(operador, {
          conceptoId: jornal.id,
          solicitud: { afectaciones: SIN_IGSS, motivo: MOTIVO },
        }),
      ).rejects.toThrow(AfectacionDeSistema);
      expect(auditoria.entradas).toEqual([]);
    });
  });

  describe('eliminar', () => {
    it('elimina un concepto propio y queda en la auditoría con cómo estaba', async () => {
      const creado = await casos.crear.ejecutar(operador, datosDeEjemplo());

      await casos.eliminar.ejecutar(operador, creado.id);

      await expect(casos.obtener.ejecutar(operador, creado.id)).rejects.toThrow(RecursoNoEncontrado);
      expect(auditoria.entradas).toEqual([
        { recurso: 'planilla.conceptos', registroId: creado.id, accion: 'eliminar', anterior: creado },
      ]);
    });

    it('un concepto de sistema no se elimina', async () => {
      const jornal = await deLey('jornal');

      await expect(casos.eliminar.ejecutar(operador, jornal.id)).rejects.toThrow(ConceptoDeSistema);
    });
  });
});

describe('el reintegro de un descuento no es salario', () => {
  it('se rechaza en la base de conceptos de otro y en su fórmula', async () => {
    const reintegro = await deLey('reintegro_de_descuento');
    const porcentaje = { formaDeCalculo: 'porcentaje' as const, baseDePorcentaje: 'conceptos' as const, valor: '5' };
    const enBase = datosDeEjemplo({ ...porcentaje, conceptosBaseIds: [reintegro.id] });
    const texto = `${reintegro.codigo} * 2`;
    const enFormula = datosDeEjemplo({ formaDeCalculo: 'formula', formulaTexto: texto, valor: null });
    await expect(casos.crear.ejecutar(operador, enBase)).rejects.toThrow(ConceptoInvalido);
    await expect(casos.crear.ejecutar(operador, enFormula)).rejects.toThrow(/no es salario/);
  });
});
