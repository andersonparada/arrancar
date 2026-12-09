import { describe, expect, it } from 'vitest';
import { jsonCanonico } from './huella-del-formato.js';

/** Ejemplos tomados de la RFC 8785 (JCS). */
describe('ejemplos de la RFC 8785', () => {
  it('números: sin ceros de más y en la notación de ECMAScript', () => {
    expect(jsonCanonico({ a: [1e30, 4.5, 0.002, 1e-27, -0, 333333333.3333333] })).toBe(
      '{"a":[1e+30,4.5,0.002,1e-27,0,333333333.3333333]}',
    );
  });

  it('el orden de llaves de la sección 3.2.3 (por unidades UTF-16)', () => {
    const entrada = {
      '\u20ac': 'Euro',
      '\r': 'CR',
      '\ufb33': 'Hebrew',
      '1': 'One',
      '😀': 'Emoji',
      '\u0080': 'C1',
      ö: 'Latin',
    };

    expect(jsonCanonico(entrada)).toBe(
      '{"\\r":"CR","1":"One","\u0080":"C1","ö":"Latin","\u20ac":"Euro","😀":"Emoji","\ufb33":"Hebrew"}',
    );
  });

  it('un valor sin espacios, con escapes y literales', () => {
    expect(jsonCanonico({ peopleCount: 1000, escapes: 'a\u000fb', literals: [null, true, false] })).toBe(
      '{"escapes":"a\\u000fb","literals":[null,true,false],"peopleCount":1000}',
    );
  });
});
