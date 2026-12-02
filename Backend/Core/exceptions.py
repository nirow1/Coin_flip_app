class InsufficientFundsError(Exception):
    """Raised when a wallet does not have enough balance for a debit."""
    def __init__(self, message: str = "Insufficient funds"):
        self.message = message
        super().__init__(self.message)


class EmailNotVerifiedError(Exception):
    """Raised when login succeeds on credentials but email is not confirmed."""

    def __init__(self, message: str = "Email not verified"):
        self.message = message
        super().__init__(self.message)