import { describe, expect, it } from 'vitest';
import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { resolverFrases } from '../documento/resolver-frases.js';
import {
  documentoDePrueba,
  fiscalDePrueba,
  lineaDePrueba,
  ORIGEN_DE_PRUEBA,
} from '../../pruebas/documentos-de-prueba.js';
import {
  CATALOGO_DE_TIPOS,
  TIPOS_DE_DTE_EMITIBLES,
  type TipoDeDteEmitible,
} from '../catalogo-de-la-sat/tipos-de-dte.js';
import { generarXmlDeAnulacion, generarXmlDeDocumento } from './generar-xml.js';

const REGIMEN_DEL_EMISOR = {
  general: 'general',
  pequeno_contribuyente: 'pequeno_contribuyente',
  agropecuario: 'primario_pecuario',
  el_de_la_factura: 'general',
};

function documentoDelTipo(tipoDte: TipoDeDteEmitible): DocumentoNeutral {
  const { emisor, abonos, referencia } = CATALOGO_DE_TIPOS[tipoDte][0]!;
  const base = documentoDePrueba();
  return documentoDePrueba({
    tipoDte,
    emisor: { ...base.emisor, regimenIva: REGIMEN_DEL_EMISOR[emisor] },
    abonos: abonos ? [{ numero: 1, venceEl: '2027-02-04', montoCentavos: 72_000 }] : [],
    notaSobre: referencia ? ORIGEN_DE_PRUEBA : null,
  });
}

/** Las que de verdad le tocan a cada tipo: los archivos esperados sirven de ejemplo a quien emite. */
const frasesDe = (documento: DocumentoNeutral) =>
  resolverFrases(documento, fiscalDePrueba({ regimenIva: documento.emisor.regimenIva }));

describe('XML del documento', () => {
  it.each([...TIPOS_DE_DTE_EMITIBLES])('%s es el archivo esperado', async (tipo) => {
    const documento = documentoDelTipo(tipo);
    const xml = generarXmlDeDocumento(documento, frasesDe(documento));

    await expect(xml.replace(/>(?=<)/g, '>\n')).toMatchFileSnapshot(`esperados/${tipo}.xml`);
  });

  it('la anulación es el archivo esperado', async () => {
    const xml = generarXmlDeAnulacion({
      // Como la devuelve una columna `uuid` de PostgreSQL.
      autorizacion: ORIGEN_DE_PRUEBA.autorizacion.toLowerCase(),
      nitDelEmisor: '12345679',
      idDelReceptor: '76543218',
      emitidoEn: '2027-01-04T10:15:00-06:00',
      anuladoEn: '2027-01-05T09:00:00-06:00',
      motivo: 'Venta cancelada',
    });

    await expect(xml.replace(/>(?=<)/g, '>\n')).toMatchFileSnapshot('esperados/anulacion.xml');
  });

  it('la referencia de una nota lleva la autorización en mayúsculas', () => {
    const autorizacion = ORIGEN_DE_PRUEBA.autorizacion.toLowerCase();
    const nota = documentoDePrueba({ tipoDte: 'NCRE', notaSobre: { ...ORIGEN_DE_PRUEBA, autorizacion } });

    const xml = generarXmlDeDocumento(nota, []);

    expect(xml).toContain(`NumeroAutorizacionDocumentoOrigen="${ORIGEN_DE_PRUEBA.autorizacion}"`);
  });

  it('escapa todo: ni <, &, ]]> ni las comillas abren nada; las tildes van tal cual', () => {
    const descripcion = 'Maíz <script> & "fino" ]]> año';

    const xml = generarXmlDeDocumento(documentoDePrueba({ lineas: [lineaDePrueba({ descripcion })] }), []);

    expect(xml).toContain('Maíz &lt;script&gt; &amp; &quot;fino&quot; ]]&gt; año');
    expect(xml).not.toContain('<script>');
    expect(xml).not.toContain('CDATA');
  });

  it.each(['\u0000', '\u0008', '\u001B', '\uD800', '\uFFFF'])('rechaza el carácter de control %j', (caracter) => {
    const documento = documentoDePrueba({ lineas: [lineaDePrueba({ descripcion: `a${caracter}b` })] });

    expect(() => generarXmlDeDocumento(documento, [])).toThrow('carácter que no se puede escribir');
  });
});
