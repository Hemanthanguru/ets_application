/* ============================================
   EXPENSE TRACKER - JAVASCRIPT
   ============================================ */

// ============ DATA MANAGEMENT ============

class ExpenseTracker {
    /**
     * Constructor for ExpenseTracker
     * Initializes the application and loads data from localStorage
     */
    constructor() {
        this.transactions = this.loadFromStorage() || [];
        this.filteredTransactions = [...this.transactions];
        this.editingId = null;
        this.currentTransactionType = null;
        this.chart = null;
        this.init();
    }

    /**
     * Initialize the application
     */
    init() {
        this.setupEventListeners();
        this.updateSummary();
        this.renderTransactions();
        this.updateChart();
    }

    /**
     * Setup all event listeners
     */
    setupEventListeners() {
        // Modal buttons
        document.getElementById('addIncomeBtn').addEventListener('click', () => this.openModal('income'));
        document.getElementById('addExpenseBtn').addEventListener('click', () => this.openModal('expense'));

        // Modal close
        document.querySelector('.close').addEventListener('click', () => this.closeModal());
        window.addEventListener('click', (e) => {
            const modal = document.getElementById('modal');
            if (e.target === modal) {
                this.closeModal();
            }
        });

        // Form submit
        document.getElementById('transactionForm').addEventListener('submit', (e) => this.handleFormSubmit(e));

        // Filter
        document.getElementById('categoryFilter').addEventListener('change', () => this.filterByCategory());
        document.getElementById('resetFilterBtn').addEventListener('click', () => this.resetFilter());

        // Export/Import
        document.getElementById('exportBtn').addEventListener('click', () => this.exportData());
        document.getElementById('importBtn').addEventListener('click', () => this.importData());
        document.getElementById('fileInput').addEventListener('change', (e) => this.handleFileImport(e));

        // Set today's date as default
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('date').valueAsDate = new Date();
    }

    /**
     * Open modal for adding transaction
     * @param {string} type - 'income' or 'expense'
     */
    openModal(type) {
        this.currentTransactionType = type;
        this.editingId = null;
        document.getElementById('modalTitle').textContent =
            type === 'income' ? 'Add Income' : 'Add Expense';
        document.getElementById('transactionForm').reset();
        document.getElementById('errorMessage').classList.remove('show');

        // Set today's date
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('date').value = today;

        document.getElementById('modal').style.display = 'block';
    }

    /**
     * Close modal
     */
    closeModal() {
        document.getElementById('modal').style.display = 'none';
        this.editingId = null;
    }

    /**
     * Validate form inputs
     * @returns {object} - {valid: boolean, error: string}
     */
    validateForm() {
        const date = document.getElementById('date').value;
        const description = document.getElementById('description').value.trim();
        const category = document.getElementById('category').value;
        const amount = parseFloat(document.getElementById('amount').value);

        if (!date) {
            return { valid: false, error: 'Please select a date.' };
        }

        if (!description) {
            return { valid: false, error: 'Please enter a description.' };
        }

        if (description.length < 2) {
            return { valid: false, error: 'Description must be at least 2 characters.' };
        }

        if (!category) {
            return { valid: false, error: 'Please select a category.' };
        }

        if (!amount || amount <= 0) {
            return { valid: false, error: 'Please enter a valid amount greater than 0.' };
        }

        return { valid: true, error: '' };
    }

    /**
     * Handle form submission
     * @param {Event} e - Form submission event
     */
    handleFormSubmit(e) {
        e.preventDefault();

        const validation = this.validateForm();
        const errorEl = document.getElementById('errorMessage');

        if (!validation.valid) {
            errorEl.textContent = validation.error;
            errorEl.classList.add('show');
            return;
        }

        errorEl.classList.remove('show');

        const transaction = {
            id: this.editingId || Date.now(),
            date: document.getElementById('date').value,
            description: document.getElementById('description').value.trim(),
            category: document.getElementById('category').value,
            amount: parseFloat(document.getElementById('amount').value),
            type: this.currentTransactionType,
            createdAt: this.editingId ?
                this.transactions.find(t => t.id === this.editingId).createdAt :
                new Date().toISOString()
        };

        if (this.editingId) {
            const index = this.transactions.findIndex(t => t.id === this.editingId);
            this.transactions[index] = transaction;
        } else {
            this.transactions.push(transaction);
        }

        this.saveToStorage();
        this.filterByCategory();
        this.updateChart();
        this.closeModal();
    }

    /**
     * Delete a transaction
     * @param {number} id - Transaction ID
     */
    deleteTransaction(id) {
        if (confirm('Are you sure you want to delete this transaction?')) {
            this.transactions = this.transactions.filter(t => t.id !== id);
            this.saveToStorage();
            this.filterByCategory();
            this.updateChart();
        }
    }

    /**
     * Edit a transaction
     * @param {number} id - Transaction ID
     */
    editTransaction(id) {
        const transaction = this.transactions.find(t => t.id === id);
        if (!transaction) return;

        this.editingId = id;
        this.currentTransactionType = transaction.type;

        document.getElementById('modalTitle').textContent = 'Edit Transaction';
        document.getElementById('date').value = transaction.date;
        document.getElementById('description').value = transaction.description;
        document.getElementById('category').value = transaction.category;
        document.getElementById('amount').value = transaction.amount;

        document.getElementById('modal').style.display = 'block';
    }

    /**
     * Calculate totals
     * @returns {object} - {income, expenses, net}
     */
    calculateTotals() {
        const totals = this.filteredTransactions.reduce((acc, transaction) => {
            if (transaction.type === 'income') {
                acc.income += transaction.amount;
            } else {
                acc.expenses += transaction.amount;
            }
            return acc;
        }, { income: 0, expenses: 0 });

        totals.net = totals.income - totals.expenses;
        return totals;
    }

    /**
     * Update summary display
     */
    updateSummary() {
        const totals = this.calculateTotals();

        document.getElementById('totalIncome').textContent =
            this.formatCurrency(totals.income);
        document.getElementById('totalExpenses').textContent =
            this.formatCurrency(totals.expenses);
        document.getElementById('netIncome').textContent =
            this.formatCurrency(totals.net);

        // Change net income color based on value
        const netElement = document.getElementById('netIncome');
        if (totals.net >= 0) {
            netElement.parentElement.classList.remove('negative');
        } else {
            netElement.parentElement.classList.add('negative');
        }
    }

    /**
     * Render transactions list
     */
    renderTransactions() {
        const list = document.getElementById('transactionsList');

        if (this.filteredTransactions.length === 0) {
            list.innerHTML = '<p class="no-transactions">No transactions yet. Start by adding income or expenses.</p>';
            return;
        }

        // Sort transactions by date (newest first)
        const sorted = [...this.filteredTransactions].sort((a, b) =>
            new Date(b.date) - new Date(a.date)
        );

        list.innerHTML = sorted.map(transaction => `
            <div class="transaction-item ${transaction.type}">
                <div class="transaction-details">
                    <div class="transaction-date">${this.formatDate(transaction.date)}</div>
                    <div class="transaction-description">${this.escapeHtml(transaction.description)}</div>
                    <span class="transaction-category">${transaction.category}</span>
                </div>
                <span class="transaction-amount">
                    ${transaction.type === 'income' ? '+' : '-'}$${transaction.amount.toFixed(2)}
                </span>
                <div class="transaction-actions">
                    <button class="btn-edit" onclick="tracker.editTransaction(${transaction.id})">Edit</button>
                    <button class="btn-delete" onclick="tracker.deleteTransaction(${transaction.id})">Delete</button>
                </div>
            </div>
        `).join('');
    }

    /**
     * Filter transactions by category
     */
    filterByCategory() {
        const selectedCategory = document.getElementById('categoryFilter').value;

        if (!selectedCategory) {
            this.filteredTransactions = [...this.transactions];
        } else {
            this.filteredTransactions = this.transactions.filter(t =>
                t.category === selectedCategory
            );
        }

        this.updateSummary();
        this.renderTransactions();
    }

    /**
     * Reset filter
     */
    resetFilter() {
        document.getElementById('categoryFilter').value = '';
        this.filteredTransactions = [...this.transactions];
        this.updateSummary();
        this.renderTransactions();
    }

    /**
     * Update expense chart
     */
    updateChart() {
        // Group expenses by category
        const expensesByCategory = this.transactions
            .filter(t => t.type === 'expense')
            .reduce((acc, transaction) => {
                if (!acc[transaction.category]) {
                    acc[transaction.category] = 0;
                }
                acc[transaction.category] += transaction.amount;
                return acc;
            }, {});

        const labels = Object.keys(expensesByCategory);
        const data = Object.values(expensesByCategory);

        if (labels.length === 0) {
            document.getElementById('expenseChart').style.display = 'none';
            return;
        }

        document.getElementById('expenseChart').style.display = 'block';

        const ctx = document.getElementById('expenseChart').getContext('2d');

        // Destroy existing chart if it exists
        if (this.chart) {
            this.chart.destroy();
        }

        // Create new chart
        this.chart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: [
                        '#6c63ff',
                        '#f7b801',
                        '#ff6b6b',
                        '#51cf66',
                        '#ffa500',
                        '#8b5cf6',
                        '#ec4899',
                        '#06b6d4',
                        '#10b981',
                        '#f59e0b',
                        '#ef4444',
                        '#8b7355'
                    ],
                    borderColor: '#fff',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 15,
                            font: {
                                size: 12
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                return context.label + ': $' + context.parsed.toFixed(2);
                            }
                        }
                    }
                }
            }
        });
    }

    /**
     * Export data as Excel Document (.xlsx)
     */
    exportData() {
        // Create a new workbook
        const wb = XLSX.utils.book_new();

        // Format data for export (Capitalized headers for better readability)
        const exportData = this.transactions.map(t => ({
            Date: t.date,
            Description: t.description,
            Category: t.category,
            Type: t.type.charAt(0).toUpperCase() + t.type.slice(1), // Capitalize
            Amount: t.amount,
            ID: t.id // Included for reference
        }));

        // Convert to worksheet
        const ws = XLSX.utils.json_to_sheet(exportData);

        // Set column widths for better readability
        const wscols = [
            { wch: 12 }, // Date
            { wch: 30 }, // Description
            { wch: 15 }, // Category
            { wch: 10 }, // Type
            { wch: 12 }, // Amount
            { wch: 15 }  // ID
        ];
        ws['!cols'] = wscols;

        // Add worksheet to workbook
        XLSX.utils.book_append_sheet(wb, ws, "Transactions");

        // Download file
        XLSX.writeFile(wb, `ExpenseTracker_${new Date().toISOString().split('T')[0]}.xlsx`);
    }

    /**
     * Import data from file
     */
    importData() {
        document.getElementById('fileInput').click();
    }

    /**
     * Handle file import
     * @param {Event} e - File input change event
     */
    handleFileImport(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();

        // Handle Excel files
        if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
            reader.onload = (event) => {
                try {
                    const data = new Uint8Array(event.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });

                    // Get first sheet
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];

                    // Convert to JSON
                    const rawData = XLSX.utils.sheet_to_json(worksheet);

                    // Transform to our format
                    const transactions = rawData.map((row, index) => {
                        // Handle date parsing from Excel serial number if necessary
                        let dateVal = row.date || row.Date;
                        // Basic check if it's an Excel date serial number (number around 40000-50000)
                        if (typeof dateVal === 'number' && dateVal > 25569) {
                            const dateObj = new Date((dateVal - 25569) * 86400 * 1000);
                            dateVal = dateObj.toISOString().split('T')[0];
                        }

                        return {
                            id: Date.now() + index + Math.random(),
                            date: dateVal,
                            description: row.description || row.Description,
                            category: row.category || row.Category,
                            amount: parseFloat(row.amount || row.Amount),
                            type: (row.type || row.Type || '').toLowerCase(),
                            createdAt: new Date().toISOString()
                        };
                    });

                    this.processImportedData(transactions);
                } catch (error) {
                    alert('Error parsing Excel file: ' + error.message);
                }
            };
            reader.readAsArrayBuffer(file);
        } else {
            // Handle JSON and CSV
            reader.onload = (event) => {
                try {
                    let data;
                    const content = event.target.result;

                    if (file.name.endsWith('.csv')) {
                        data = this.parseCSV(content);
                    } else {
                        data = JSON.parse(content);
                    }
                    this.processImportedData(data);
                } catch (error) {
                    alert('Error importing data: ' + error.message);
                }
            };
            reader.readAsText(file);
        }

        // Reset file input
        document.getElementById('fileInput').value = '';
    }

    /**
     * Process and validate imported data array
     * @param {Array} data 
     */
    processImportedData(data) {
        // Validate imported data
        if (!Array.isArray(data)) {
            throw new Error('Invalid data format');
        }

        // Validate each transaction
        data.forEach(t => {
            if (!t.date || !t.description || !t.category || !t.amount || !t.type) {
                console.error('Invalid transaction:', t);
                throw new Error('Invalid transaction format. Missing required fields (date, description, category, amount, type).');
            }
            // Add IDs if missing
            if (!t.id) t.id = Date.now() + Math.random();
            // Normalize type
            t.type = t.type.toLowerCase();
        });

        // Ask user if they want to merge or replace
        const merge = confirm('Do you want to merge with existing data? (OK=Merge, Cancel=Replace)');

        if (merge) {
            // Check for duplicate IDs
            const existingIds = new Set(this.transactions.map(t => t.id));
            const newTransactions = data.filter(t => !existingIds.has(t.id));
            this.transactions.push(...newTransactions);
        } else {
            this.transactions = data;
        }

        this.saveToStorage();
        this.filterByCategory();
        this.updateChart();
        alert('Data imported successfully!');
    }

    /**
     * Parse CSV content into transaction objects
     * @param {string} csvText 
     * @returns {array}
     */
    parseCSV(csvText) {
        const lines = csvText.split('\n');
        if (lines.length < 2) throw new Error('CSV file is empty or missing headers');

        const headers = lines[0].trim().split(',').map(h => h.trim().toLowerCase());
        const requiredHeaders = ['date', 'description', 'category', 'amount', 'type'];

        // Check if all required headers are present
        const missingHeader = requiredHeaders.find(h => !headers.includes(h));
        if (missingHeader) {
            throw new Error(`Missing required column: ${missingHeader}`);
        }

        const transactions = [];

        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            const values = line.split(','); // Simple split, assumes no commas in values for now

            // Should match header length roughly, but we map by index
            const entry = {};
            headers.forEach((header, index) => {
                let value = values[index] ? values[index].trim() : '';

                // Type conversion
                if (header === 'amount') {
                    value = parseFloat(value);
                }

                entry[header] = value;
            });

            // Basic validation for this row
            if (entry.date && entry.description && entry.amount) {
                // Generate ID and createdAt if not present
                if (!entry.id) entry.id = Date.now() + i;
                if (!entry.createdAt) entry.createdAt = new Date().toISOString();

                transactions.push(entry);
            }
        }

        return transactions;
    }

    /**
     * Format currency
     * @param {number} amount - Amount to format
     * @returns {string} - Formatted currency string
     */
    formatCurrency(amount) {
        return '$' + amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    /**
     * Format date
     * @param {string} dateStr - Date string (YYYY-MM-DD)
     * @returns {string} - Formatted date string
     */
    formatDate(dateStr) {
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return new Date(dateStr).toLocaleDateString('en-US', options);
    }

    /**
     * Escape HTML to prevent XSS
     * @param {string} text - Text to escape
     * @returns {string} - Escaped text
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Save data to localStorage
     */
    saveToStorage() {
        localStorage.setItem('expenseTrackerData', JSON.stringify(this.transactions));
    }

    /**
     * Load data from localStorage
     * @returns {array} - Array of transactions
     */
    loadFromStorage() {
        try {
            const data = localStorage.getItem('expenseTrackerData');
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error('Error loading data from storage:', error);
            return null;
        }
    }
}

// ============ INITIALIZE APPLICATION ============

// Create global tracker instance
let tracker;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    tracker = new ExpenseTracker();
});
