-- Cuántas filas tiene cada tabla. Se usa al respaldar y al restaurar, para comparar.
select format('%s.%s %s', schemaname, tablename,
         (xpath('/row/c/text()',
            query_to_xml(format('select count(*) as c from %I.%I', schemaname, tablename), false, true, '')))[1]::text)
  from pg_tables
 where schemaname not in ('pg_catalog', 'information_schema')
 order by 1;
