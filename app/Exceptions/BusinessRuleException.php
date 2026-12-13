<?php

namespace App\Exceptions;

use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * Thrown when a request is valid in shape but breaks a business rule
 * (slot taken, stock too low, shift closed...). Rendered as a validation
 * error so Inertia forms show it next to the right field.
 */
class BusinessRuleException extends RuntimeException
{
    public function __construct(string $message, public readonly string $field = 'general')
    {
        parent::__construct($message);
    }

    public function toValidationException(): ValidationException
    {
        return ValidationException::withMessages([$this->field => $this->getMessage()]);
    }
}
