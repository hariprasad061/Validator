const libxmljs = require('libxmljs2');

function validateXmlWithSchema(xmlText, xsdText) {
  const xmlDoc = libxmljs.parseXml(xmlText);
  const xsdDoc = libxmljs.parseXml(xsdText);
  const valid = xmlDoc.validate(xsdDoc);
  const errors = (xmlDoc.validationErrors || []).map(err => err.message.trim());

  return {
    valid,
    errors,
  };
}

function validateRules(xmlText, rules) {
  const xmlDoc = libxmljs.parseXml(xmlText);
  const errors = [];

  rules.forEach((rule, index) => {
    const { xpath, type, expected, message } = rule;
    if (!xpath || !type) {
      return;
    }

    const nodes = xmlDoc.find(xpath);
    const ruleLabel = message || `Rule ${index + 1}`;

    if (type === 'required') {
      if (nodes.length === 0) {
        errors.push(`${ruleLabel}: expected node matching ${xpath}`);
      }
      return;
    }

    if (nodes.length === 0) {
      errors.push(`${ruleLabel}: no node found for ${xpath}`);
      return;
    }

    const nodeValue = nodes[0].text().trim();

    if (type === 'contains' && expected && !nodeValue.includes(expected)) {
      errors.push(`${ruleLabel}: expected value to contain '${expected}'`);
    }

    if (type === 'regex' && expected) {
      const regex = new RegExp(expected);
      if (!regex.test(nodeValue)) {
        errors.push(`${ruleLabel}: value '${nodeValue}' does not match ${expected}`);
      }
    }

    if (type === 'minLength' && expected) {
      if (nodeValue.length < Number(expected)) {
        errors.push(`${ruleLabel}: value length must be at least ${expected}`);
      }
    }

    if (type === 'maxLength' && expected) {
      if (nodeValue.length > Number(expected)) {
        errors.push(`${ruleLabel}: value length must be at most ${expected}`);
      }
    }
  });

  return { valid: errors.length === 0, errors };
}

module.exports = { validateXmlWithSchema, validateRules };
