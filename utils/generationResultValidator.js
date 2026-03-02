import Ajv2020 from 'ajv/dist/2020'
import schema from '../schemas/schema-strict-core.v1.json'

const ajv = new Ajv2020({
  allErrors: true,
  strict: false
})

const validate = ajv.compile(schema)

function formatErrors(errors = []) {
  return errors.map((error) => {
    const path = error.instancePath || error.schemaPath || '(root)'
    return `${path} ${error.message}`
  })
}

export function validateGenerationResultContract(payload) {
  const valid = validate(payload)
  return {
    valid: Boolean(valid),
    errors: valid ? [] : formatErrors(validate.errors)
  }
}
