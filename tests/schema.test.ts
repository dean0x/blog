import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serializeSchema } from '../src/lib/structured-data.ts';

test('a title that contains </script> cannot close the structured data script', () => {
  const schema = { headline: 'Title </script><script>text</script>' };
  const text = serializeSchema(schema);
  assert.ok(!text.includes('<'));
  assert.deepEqual(JSON.parse(text), schema);
});
